"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Loader2,
  Plus,
  Scale,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import type { WeightLog } from "@/src/types/health";
import { createClient } from "@/src/utils/supabase/client";
import { formatLocalDateISO } from "@/src/lib/health-utils";
import { formatAgeAtMemory, formatDateVi } from "@/src/lib/date-utils";
import { WeightChart } from "@/src/components/health/WeightChart";

interface WeightTrackerSectionProps {
  petId: string;
  petName: string;
  petBirthDate: string | null;
  initialLogs: WeightLog[];
  currentUserId: string | null;
}

export function WeightTrackerSection({
  petId,
  petName,
  petBirthDate,
  initialLogs,
  currentUserId,
}: WeightTrackerSectionProps) {
  const router = useRouter();
  const isAuthenticated = Boolean(currentUserId);

  const [logs, setLogs] = useState<WeightLog[]>(initialLogs);
  const [showForm, setShowForm] = useState(false);
  const [weightInput, setWeightInput] = useState("");
  const [measuredAt, setMeasuredAt] = useState(() => formatLocalDateISO());
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const latest = logs.length > 0 ? logs[logs.length - 1] : null;
  const previous = logs.length > 1 ? logs[logs.length - 2] : null;
  const latestDelta =
    latest && previous
      ? Number((latest.weight_kg - previous.weight_kg).toFixed(2))
      : null;
  const maxWeight =
    logs.length > 0 ? Math.max(...logs.map((l) => l.weight_kg)) : null;

  async function handleAddWeight(e: React.FormEvent) {
    e.preventDefault();
    const parsed = Number(weightInput.replace(",", "."));
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed >= 100) {
      setError("Vui lòng nhập cân nặng hợp lệ (ví dụ: 3.45).");
      return;
    }

    setSaving(true);
    setError(null);

    const supabase = createClient();
    const { data, error: insertErr } = await supabase
      .from("weight_logs")
      .insert({
        pet_id: petId,
        weight_kg: Number(parsed.toFixed(2)),
        measured_at: measuredAt,
        note: note.trim() || null,
        created_by_user_id: currentUserId,
      })
      .select("*")
      .single();

    if (insertErr || !data) {
      setError(insertErr?.message || "Không thể lưu cân nặng.");
      setSaving(false);
      return;
    }

    const newLog: WeightLog = {
      ...data,
      weight_kg: Number(data.weight_kg),
    };

    setLogs((prev) =>
      [...prev, newLog].sort((a, b) => a.measured_at.localeCompare(b.measured_at))
    );
    setWeightInput("");
    setNote("");
    setMeasuredAt(formatLocalDateISO());
    setShowForm(false);
    setSaving(false);
    router.refresh();
  }

  async function handleDelete(id: string) {
    const ok = window.confirm("Xóa lần ghi cân nặng này?");
    if (!ok) return;

    const supabase = createClient();
    const { error: delErr } = await supabase.from("weight_logs").delete().eq("id", id);
    if (delErr) {
      window.alert(`Không thể xóa: ${delErr.message}`);
      return;
    }

    setLogs((prev) => prev.filter((l) => l.id !== id));
    router.refresh();
  }

  return (
    <section className="bg-white/95 rounded-[32px] border-2 border-[#F5E6DC] p-5 sm:p-7 shadow-[0_8px_28px_rgba(255,181,194,0.14)] space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#4A3B32] flex items-center gap-2">
            <Scale className="w-6 h-6 text-[#FF7A95]" />
            Biểu đồ cân nặng của {petName}
          </h2>
          <p className="text-xs sm:text-sm text-[#8B756A]">
            Theo dõi đà phát triển cân nặng qua từng giai đoạn
          </p>
        </div>

        {isAuthenticated && (
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FFB5C2] hover:bg-[#FFA0B1] text-[#4A3B32] font-display font-extrabold text-xs sm:text-sm shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            Ghi cân nặng
          </button>
        )}
      </div>

      {/* Add Form */}
      {showForm && isAuthenticated && (
        <form
          onSubmit={handleAddWeight}
          className="p-4 sm:p-5 rounded-3xl bg-[#FFFBF5] border-2 border-[#FFD1DC] space-y-3.5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Cân nặng (kg) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                max="50"
                required
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder="Ví dụ: 3.45"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Ngày cân *
              </label>
              <input
                type="date"
                required
                value={measuredAt}
                onChange={(e) => setMeasuredAt(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Ghi chú (tùy chọn)
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Vd: Sau khi đổi hạt mới..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#FFB5C2]"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-bold text-[#B53D56] bg-[#FFF0F3] p-2.5 rounded-xl">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 rounded-2xl bg-[#F3ECE6] text-xs font-bold text-[#6E5A4F] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-2xl bg-[#FFB5C2] hover:bg-[#FFA0B1] text-xs font-extrabold text-[#4A3B32] cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Lưu cân nặng
            </button>
          </div>
        </form>
      )}

      {/* Summary Stats */}
      {latest && (
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5">
          <div className="rounded-3xl bg-[#FFF0F3] border border-[#FFCAD4] p-3.5">
            <p className="text-[11px] font-extrabold uppercase text-[#B55B70]">
              Gần nhất
            </p>
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#4A3B32] mt-0.5">
              {latest.weight_kg.toFixed(2)} <span className="text-sm font-bold">kg</span>
            </p>
            {latestDelta !== null ? (
              <p className="text-[11px] font-bold mt-0.5 inline-flex items-center gap-0.5 text-[#7A5460]">
                {latestDelta > 0 ? (
                  <TrendingUp className="w-3.5 h-3.5 text-[#2D6A4F]" />
                ) : latestDelta < 0 ? (
                  <TrendingDown className="w-3.5 h-3.5 text-[#D94A6B]" />
                ) : null}
                {latestDelta > 0
                  ? `+${latestDelta} kg`
                  : latestDelta < 0
                    ? `${latestDelta} kg`
                    : "Không đổi"}
              </p>
            ) : (
              <p className="text-[11px] font-semibold text-[#9C6673] mt-0.5">
                {formatDateVi(latest.measured_at)}
              </p>
            )}
          </div>

          <div className="rounded-3xl bg-[#E8FAF3] border border-[#A8E6CF] p-3.5">
            <p className="text-[11px] font-extrabold uppercase text-[#2D6A4F]">
              Cao nhất
            </p>
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#4A3B32] mt-0.5">
              {maxWeight?.toFixed(2)} <span className="text-sm font-bold">kg</span>
            </p>
            <p className="text-[11px] font-semibold text-[#3C7A61] mt-0.5">
              Kỷ lục mũm mĩm 🐾
            </p>
          </div>

          <div className="rounded-3xl bg-[#F3ECFF] border border-[#D4B5FF] p-3.5">
            <p className="text-[11px] font-extrabold uppercase text-[#6D4CA3]">
              Số lần cân
            </p>
            <p className="font-display text-xl sm:text-2xl font-extrabold text-[#4A3B32] mt-0.5">
              {logs.length}
            </p>
            <p className="text-[11px] font-semibold text-[#7C6899] mt-0.5">
              Mốc ghi nhận
            </p>
          </div>
        </div>
      )}

      {/* Chart or Empty State */}
      {logs.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-[#E8D5C8] bg-[#FFFBF5] p-8 text-center space-y-2">
          <p className="font-display font-extrabold text-base text-[#4A3B32]">
            Chưa có dữ liệu cân nặng nào
          </p>
          <p className="text-xs sm:text-sm text-[#8B756A]">
            {isAuthenticated
              ? "Bấm nút “Ghi cân nặng” để vẽ biểu đồ tăng trưởng đầu tiên cho bé mèo nhé!"
              : "Gia đình sẽ cập nhật cân nặng của bé mèo sớm nhé."}
          </p>
        </div>
      ) : (
        <>
          <WeightChart logs={logs} petBirthDate={petBirthDate} />

          {/* Recent History List */}
          <div className="pt-2 border-t border-[#F7EAE1]">
            <p className="text-xs font-extrabold uppercase tracking-wide text-[#9C8275] mb-2.5">
              Lịch sử cân gần đây
            </p>
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {[...logs].reverse().map((log) => {
                const age = formatAgeAtMemory(petBirthDate, log.measured_at);
                return (
                  <div
                    key={log.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-[#FFFBF5] border border-[#F0DDD0]"
                  >
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <span className="font-display font-extrabold text-sm text-[#D94A6B] min-w-[60px]">
                        {log.weight_kg.toFixed(2)} kg
                      </span>
                      <span className="text-xs font-bold text-[#6E5A4F]">
                        {formatDateVi(log.measured_at)}
                      </span>
                      {age && (
                        <span className="px-2 py-0.5 rounded-full bg-[#FFF8E1] text-[11px] font-bold text-[#7A5D18]">
                          {age}
                        </span>
                      )}
                      {log.note && (
                        <span className="text-xs text-[#8B756A] truncate">
                          — {log.note}
                        </span>
                      )}
                    </div>

                    {currentUserId && log.created_by_user_id === currentUserId && (
                      <button
                        type="button"
                        onClick={() => handleDelete(log.id)}
                        title="Xóa"
                        className="p-1.5 rounded-xl text-[#A68E82] hover:bg-[#FFF0F3] hover:text-[#D94A6B] transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
