"use client";

import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  Calendar,
  Edit3,
  FileText,
  Film,
  ImagePlus,
  Loader2,
  Plus,
  Stethoscope,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import type { GalleryMediaItem } from "@/src/types/database";
import type { VetAttachment, VetVisit } from "@/src/types/health";
import { createClient } from "@/src/utils/supabase/client";
import { uploadFileToDrive } from "@/src/lib/drive-upload-client";
import { getDriveThumbnailUrl } from "@/src/lib/drive-urls";
import { formatAgeAtMemory, formatDateVi } from "@/src/lib/date-utils";
import { formatLocalDateISO, formatVnd } from "@/src/lib/health-utils";
import { MediaLightbox } from "@/src/components/gallery/MediaLightbox";

interface PendingAttachment {
  localId: string;
  file: File;
  previewUrl: string;
  isVideo: boolean;
  progress: number;
  uploading: boolean;
}

interface VetVisitsSectionProps {
  petId: string;
  petName: string;
  petBirthDate: string | null;
  initialVisits: VetVisit[];
  currentUserId: string | null;
}

export function VetVisitsSection({
  petId,
  petName,
  petBirthDate,
  initialVisits,
  currentUserId,
}: VetVisitsSectionProps) {
  const router = useRouter();
  const isAuthenticated = Boolean(currentUserId);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [visits, setVisits] = useState<VetVisit[]>(initialVisits);
  const [showForm, setShowForm] = useState(false);
  const [editingVisit, setEditingVisit] = useState<VetVisit | null>(null);

  const [visitDate, setVisitDate] = useState(() => formatLocalDateISO());
  const [clinicName, setClinicName] = useState("");
  const [reason, setReason] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [treatment, setTreatment] = useState("");
  const [costInput, setCostInput] = useState("");
  const [keptAttachments, setKeptAttachments] = useState<VetAttachment[]>([]);
  const [removedAttachments, setRemovedAttachments] = useState<VetAttachment[]>([]);
  const [pendingFiles, setPendingFiles] = useState<PendingAttachment[]>([]);

  const [saving, setSaving] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [lightboxState, setLightboxState] = useState<{
    items: GalleryMediaItem[];
    index: number;
  } | null>(null);

  const totalCost = visits.reduce((sum, v) => sum + (v.cost_vnd ?? 0), 0);

  function resetForm() {
    pendingFiles.forEach((pf) => URL.revokeObjectURL(pf.previewUrl));
    setEditingVisit(null);
    setVisitDate(formatLocalDateISO());
    setClinicName("");
    setReason("");
    setDiagnosis("");
    setTreatment("");
    setCostInput("");
    setKeptAttachments([]);
    setRemovedAttachments([]);
    setPendingFiles([]);
    setError(null);
    setStatusText(null);
  }

  function openNewForm() {
    resetForm();
    setShowForm(true);
  }

  function openEditForm(visit: VetVisit) {
    resetForm();
    setEditingVisit(visit);
    setVisitDate(visit.visit_date);
    setClinicName(visit.clinic_name ?? "");
    setReason(visit.reason);
    setDiagnosis(visit.diagnosis ?? "");
    setTreatment(visit.treatment ?? "");
    setCostInput(visit.cost_vnd !== null ? String(visit.cost_vnd) : "");
    setKeptAttachments(visit.attachments);
    setShowForm(true);
  }

  function handleSelectFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const added: PendingAttachment[] = files.map((file) => ({
      localId: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      isVideo: file.type.startsWith("video/") || /\.(mp4|mov|webm|m4v)$/i.test(file.name),
      progress: 0,
      uploading: false,
    }));

    setPendingFiles((prev) => [...prev, ...added]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removePending(localId: string) {
    setPendingFiles((prev) => {
      const target = prev.find((f) => f.localId === localId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.localId !== localId);
    });
  }

  function removeKept(att: VetAttachment) {
    setKeptAttachments((prev) => prev.filter((a) => a.drive_file_id !== att.drive_file_id));
    setRemovedAttachments((prev) => [...prev, att]);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!reason.trim()) {
      setError("Vui lòng nhập lý do khám thú y.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const uploadedAttachments: VetAttachment[] = [];

      for (let i = 0; i < pendingFiles.length; i += 1) {
        const pf = pendingFiles[i];
        setStatusText(
          `Đang tải hồ sơ khám lên Google Drive (${i + 1}/${pendingFiles.length})...`
        );
        setPendingFiles((prev) =>
          prev.map((item) =>
            item.localId === pf.localId ? { ...item, uploading: true, progress: 5 } : item
          )
        );

        const uploaded = await uploadFileToDrive(pf.file, {
          subfolder: "Health",
          onProgress: (pct) => {
            setPendingFiles((prev) =>
              prev.map((item) =>
                item.localId === pf.localId ? { ...item, progress: pct } : item
              )
            );
          },
        });

        uploadedAttachments.push({
          drive_file_id: uploaded.driveFileId,
          file_name: uploaded.fileName,
          mime_type: uploaded.mimeType,
          media_type: uploaded.mediaType,
        });
      }

      setStatusText("Đang lưu nhật ký khám...");

      const cleanedCost = costInput.replace(/[^\d]/g, "");
      const parsedCost = cleanedCost ? Number(cleanedCost) : null;

      const finalAttachments = [...keptAttachments, ...uploadedAttachments];
      const payload = {
        pet_id: petId,
        visit_date: visitDate,
        clinic_name: clinicName.trim() || null,
        reason: reason.trim(),
        diagnosis: diagnosis.trim() || null,
        treatment: treatment.trim() || null,
        cost_vnd: parsedCost !== null && Number.isFinite(parsedCost) ? parsedCost : null,
        attachments: finalAttachments,
      };

      const supabase = createClient();

      if (editingVisit) {
        const { data, error: updErr } = await supabase
          .from("vet_visits")
          .update(payload)
          .eq("id", editingVisit.id)
          .select("*")
          .single();

        if (updErr || !data) {
          throw new Error(updErr?.message || "Không thể cập nhật nhật ký khám.");
        }

        if (removedAttachments.length > 0) {
          await fetch("/api/drive/delete", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              driveFileIds: removedAttachments.map((a) => a.drive_file_id),
            }),
          }).catch(() => {});
        }

        const updatedVisit: VetVisit = {
          ...data,
          cost_vnd: data.cost_vnd !== null ? Number(data.cost_vnd) : null,
          attachments: Array.isArray(data.attachments)
            ? (data.attachments as VetAttachment[])
            : [],
        };

        setVisits((prev) =>
          prev
            .map((v) => (v.id === editingVisit.id ? updatedVisit : v))
            .sort((a, b) => b.visit_date.localeCompare(a.visit_date))
        );
      } else {
        const { data, error: insErr } = await supabase
          .from("vet_visits")
          .insert({
            ...payload,
            created_by_user_id: currentUserId,
          })
          .select("*")
          .single();

        if (insErr || !data) {
          throw new Error(insErr?.message || "Không thể thêm nhật ký khám.");
        }

        const createdVisit: VetVisit = {
          ...data,
          cost_vnd: data.cost_vnd !== null ? Number(data.cost_vnd) : null,
          attachments: Array.isArray(data.attachments)
            ? (data.attachments as VetAttachment[])
            : [],
        };

        setVisits((prev) =>
          [createdVisit, ...prev].sort((a, b) => b.visit_date.localeCompare(a.visit_date))
        );
      }

      resetForm();
      setShowForm(false);
      setSaving(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
      setSaving(false);
      setStatusText(null);
    }
  }

  async function handleDelete(visit: VetVisit) {
    const ok = window.confirm(
      `Xóa nhật ký khám ngày ${formatDateVi(visit.visit_date)}? Ảnh đính kèm trên Google Drive cũng sẽ chuyển vào thùng rác.`
    );
    if (!ok) return;

    const supabase = createClient();
    const { error: delErr } = await supabase.from("vet_visits").delete().eq("id", visit.id);
    if (delErr) {
      window.alert(`Không thể xóa: ${delErr.message}`);
      return;
    }

    if (visit.attachments.length > 0) {
      await fetch("/api/drive/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          driveFileIds: visit.attachments.map((a) => a.drive_file_id),
        }),
      }).catch(() => {});
    }

    setVisits((prev) => prev.filter((v) => v.id !== visit.id));
    router.refresh();
  }

  function openAttachmentLightbox(visit: VetVisit, index: number) {
    const items: GalleryMediaItem[] = visit.attachments.map((att, idx) => ({
      id: `${visit.id}-${idx}`,
      post_id: visit.id,
      pet_id: visit.pet_id,
      media_type: att.media_type,
      drive_file_id: att.drive_file_id,
      file_name: att.file_name,
      mime_type: att.mime_type,
      file_size: null,
      width: null,
      height: null,
      duration_ms: null,
      sort_order: idx,
      captured_at: visit.visit_date,
      created_at: visit.created_at,
      post_caption: [
        visit.clinic_name ? `🏥 ${visit.clinic_name}` : null,
        `Lý do: ${visit.reason}`,
        visit.diagnosis ? `Chẩn đoán: ${visit.diagnosis}` : null,
        visit.treatment ? `Điều trị: ${visit.treatment}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
      memory_date: visit.visit_date,
      author: null,
      tags: [],
    }));

    setLightboxState({ items, index });
  }

  return (
    <section
      id="vet-visits"
      className="bg-white/95 rounded-[32px] border-2 border-[#F5E6DC] p-5 sm:p-7 shadow-[0_8px_28px_rgba(168,230,207,0.18)] space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#4A3B32] flex items-center gap-2">
            <Stethoscope className="w-6 h-6 text-[#40916C]" />
            Nhật ký khám thú y
          </h2>
          <p className="text-xs sm:text-sm text-[#8B756A]">
            Lưu lại bệnh án, đơn thuốc & ảnh sổ tiêm của {petName}
            {visits.length > 0 && ` • ${visits.length} lần khám`}
            {totalCost > 0 && ` • Tổng ${formatVnd(totalCost)}`}
          </p>
        </div>

        {isAuthenticated && (
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#A8E6CF] hover:bg-[#91DDBF] text-[#234E3C] font-display font-extrabold text-xs sm:text-sm shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            Ghi lần khám mới
          </button>
        )}
      </div>

      {/* Add / Edit Form */}
      {showForm && isAuthenticated && (
        <form
          onSubmit={handleSave}
          className="p-4 sm:p-5 rounded-3xl bg-[#FFFBF5] border-2 border-[#A8E6CF] space-y-4"
        >
          <p className="font-display font-extrabold text-sm text-[#4A3B32]">
            {editingVisit ? "Chỉnh sửa hồ sơ khám thú y" : "Thêm lần khám thú y mới"}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Ngày khám *
              </label>
              <input
                type="date"
                required
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#A8E6CF]"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Phòng khám / Bác sĩ
              </label>
              <input
                type="text"
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                placeholder="Ví dụ: Phòng khám thú y PetCare"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#A8E6CF]"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Lý do khám *
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ví dụ: Tiêm nhắc 4 bệnh, khám nấm tai, triệt sản..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#A8E6CF]"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Chi phí (VNĐ — tùy chọn)
              </label>
              <input
                type="number"
                min="0"
                step="1000"
                value={costInput}
                onChange={(e) => setCostInput(e.target.value)}
                placeholder="Ví dụ: 350000"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#A8E6CF]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
              Chẩn đoán của bác sĩ
            </label>
            <textarea
              rows={2}
              value={diagnosis}
              onChange={(e) => setDiagnosis(e.target.value)}
              placeholder="Tình trạng sức khỏe, nhiệt độ, kết luận..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#A8E6CF] resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
              Đơn thuốc & hướng dẫn chăm sóc
            </label>
            <textarea
              rows={2}
              value={treatment}
              onChange={(e) => setTreatment(e.target.value)}
              placeholder="Tên thuốc, liều dùng, lịch tái khám..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#A8E6CF] resize-none"
            />
          </div>

          {/* Attachments uploader (Google Drive ChipJournal/Health) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-extrabold text-[#6E5A4F]">
                Đính kèm ảnh sổ tiêm, đơn thuốc, kết quả xét nghiệm (lưu vào Drive/Health)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                multiple
                onChange={handleSelectFiles}
                className="hidden"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E8FAF3] hover:bg-[#D1F5E6] text-xs font-extrabold text-[#2D6A4F] cursor-pointer"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                Chọn ảnh
              </button>
            </div>

            {(keptAttachments.length > 0 || pendingFiles.length > 0) && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                {keptAttachments.map((att) => (
                  <div
                    key={att.drive_file_id}
                    className="relative aspect-square rounded-2xl overflow-hidden bg-[#FFF0E6] border border-[#F0DDD0]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getDriveThumbnailUrl(att.drive_file_id, 400)}
                      alt={att.file_name}
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => removeKept(att)}
                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}

                {pendingFiles.map((pf) => (
                  <div
                    key={pf.localId}
                    className="relative aspect-square rounded-2xl overflow-hidden bg-[#FFF0E6] border border-[#F0DDD0]"
                  >
                    {pf.isVideo ? (
                      <video src={pf.previewUrl} muted className="w-full h-full object-cover" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={pf.previewUrl}
                        alt={pf.file.name}
                        className="w-full h-full object-cover"
                      />
                    )}
                    {pf.isVideo && (
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-bold flex items-center gap-0.5">
                        <Film className="w-2.5 h-2.5" /> Video
                      </span>
                    )}
                    {pf.uploading && (
                      <div className="absolute inset-0 bg-black/55 flex items-center justify-center text-white text-xs font-extrabold">
                        {pf.progress}%
                      </div>
                    )}
                    {!saving && (
                      <button
                        type="button"
                        onClick={() => removePending(pf.localId)}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <p className="text-xs font-bold text-[#B53D56] bg-[#FFF0F3] p-2.5 rounded-xl">
              {error}
            </p>
          )}

          {statusText && (
            <p className="text-xs font-bold text-[#2D6A4F] bg-[#E8FAF3] p-2.5 rounded-xl flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {statusText}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="px-4 py-2 rounded-2xl bg-[#F3ECE6] text-xs font-bold text-[#6E5A4F] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-2xl bg-[#A8E6CF] hover:bg-[#91DDBF] text-xs font-extrabold text-[#234E3C] cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingVisit ? "Cập nhật hồ sơ" : "Lưu lần khám"}
            </button>
          </div>
        </form>
      )}

      {/* Visits List */}
      {visits.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-[#E8D5C8] bg-[#FFFBF5] p-8 text-center space-y-2">
          <p className="font-display font-extrabold text-base text-[#4A3B32]">
            Chưa có lịch sử khám thú y nào
          </p>
          <p className="text-xs sm:text-sm text-[#8B756A]">
            {isAuthenticated
              ? "Lưu lại các lần đi khám, chụp ảnh đơn thuốc hoặc sổ tiêm để dễ tra cứu bất cứ lúc nào."
              : "Chúc bé mèo luôn khỏe mạnh và ít phải gặp bác sĩ thú y nhất có thể! 🐾"}
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {visits.map((visit) => {
            const age = formatAgeAtMemory(petBirthDate, visit.visit_date);
            const costLabel = formatVnd(visit.cost_vnd);
            return (
              <article
                key={visit.id}
                className="rounded-3xl bg-[#FFFBF5] border border-[#F0DDD0] p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#E8FAF3] border border-[#A8E6CF] text-xs font-extrabold text-[#2D6A4F]">
                        <Calendar className="w-3.5 h-3.5" />
                        {formatDateVi(visit.visit_date)}
                      </span>
                      {age && (
                        <span className="px-2.5 py-0.5 rounded-full bg-[#FFF8E1] border border-[#FFE699] text-[11px] font-bold text-[#7A5D18]">
                          Lúc {age}
                        </span>
                      )}
                      {visit.clinic_name && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#6E5A4F]">
                          <Building2 className="w-3.5 h-3.5 text-[#9C8275]" />
                          {visit.clinic_name}
                        </span>
                      )}
                      {costLabel && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFF0F3] text-xs font-extrabold text-[#B53D56]">
                          <Wallet className="w-3 h-3" />
                          {costLabel}
                        </span>
                      )}
                    </div>

                    <h3 className="font-display font-extrabold text-base sm:text-lg text-[#4A3B32]">
                      {visit.reason}
                    </h3>
                  </div>

                  {currentUserId && visit.created_by_user_id === currentUserId && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditForm(visit)}
                        title="Chỉnh sửa"
                        className="p-1.5 rounded-xl text-[#8B756A] hover:bg-white hover:text-[#4A3B32] transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(visit)}
                        title="Xóa"
                        className="p-1.5 rounded-xl text-[#8B756A] hover:bg-[#FFF0F3] hover:text-[#D94A6B] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {(visit.diagnosis || visit.treatment) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs sm:text-sm">
                    {visit.diagnosis && (
                      <div className="p-3 rounded-2xl bg-white border border-[#F3E5DC]">
                        <p className="text-[11px] font-extrabold uppercase text-[#9C8275] mb-1">
                          Chẩn đoán
                        </p>
                        <p className="text-[#4A3B32] whitespace-pre-wrap leading-relaxed">
                          {visit.diagnosis}
                        </p>
                      </div>
                    )}
                    {visit.treatment && (
                      <div className="p-3 rounded-2xl bg-white border border-[#F3E5DC]">
                        <p className="text-[11px] font-extrabold uppercase text-[#9C8275] mb-1">
                          Đơn thuốc / Điều trị
                        </p>
                        <p className="text-[#4A3B32] whitespace-pre-wrap leading-relaxed">
                          {visit.treatment}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {visit.attachments.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-extrabold uppercase text-[#9C8275] flex items-center gap-1">
                      <FileText className="w-3.5 h-3.5" />
                      Hồ sơ & ảnh đính kèm ({visit.attachments.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {visit.attachments.map((att, idx) => (
                        <button
                          key={att.drive_file_id}
                          type="button"
                          onClick={() => openAttachmentLightbox(visit, idx)}
                          className="relative w-20 h-20 rounded-2xl overflow-hidden bg-[#FFF0E6] border border-[#E8D5C8] hover:scale-105 transition-transform cursor-pointer"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={getDriveThumbnailUrl(att.drive_file_id, 300)}
                            alt={att.file_name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Lightbox for vet attachments */}
      {lightboxState && (
        <MediaLightbox
          items={lightboxState.items}
          currentIndex={lightboxState.index}
          onClose={() => setLightboxState(null)}
          onNavigate={(idx) =>
            setLightboxState((prev) => (prev ? { ...prev, index: idx } : null))
          }
        />
      )}
    </section>
  );
}
