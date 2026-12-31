"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Edit3,
  Loader2,
  Plus,
  Syringe,
  Trash2,
} from "lucide-react";
import {
  SCHEDULE_CATEGORY_META,
  SCHEDULE_PRESETS,
  type HealthSchedule,
  type HealthScheduleCategory,
} from "@/src/types/health";
import { createClient } from "@/src/utils/supabase/client";
import {
  addDaysToDateStr,
  formatIntervalVi,
  formatLocalDateISO,
  getScheduleUrgency,
} from "@/src/lib/health-utils";
import { formatDateVi } from "@/src/lib/date-utils";

interface HealthScheduleSectionProps {
  petId: string;
  petName: string;
  initialSchedules: HealthSchedule[];
  currentUserId: string | null;
}

const emptySubscribe = () => () => {};

export function HealthScheduleSection({
  petId,
  petName,
  initialSchedules,
  currentUserId,
}: HealthScheduleSectionProps) {
  const router = useRouter();
  const isAuthenticated = Boolean(currentUserId);
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const [schedules, setSchedules] = useState<HealthSchedule[]>(initialSchedules);
  const [categoryFilter, setCategoryFilter] = useState<"all" | HealthScheduleCategory>("all");

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<HealthScheduleCategory>("vaccine");
  const [title, setTitle] = useState("");
  const [lastDoneDate, setLastDoneDate] = useState("");
  const [intervalDays, setIntervalDays] = useState("365");
  const [nextDueDate, setNextDueDate] = useState(() =>
    addDaysToDateStr(formatLocalDateISO(), 30)
  );
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredSchedules = useMemo(() => {
    const list =
      categoryFilter === "all"
        ? schedules
        : schedules.filter((s) => s.category === categoryFilter);
    return [...list].sort((a, b) => a.next_due_date.localeCompare(b.next_due_date));
  }, [schedules, categoryFilter]);

  function openNewForm() {
    setEditingId(null);
    setCategory("vaccine");
    setTitle("");
    const today = formatLocalDateISO();
    setLastDoneDate(today);
    setIntervalDays("365");
    setNextDueDate(addDaysToDateStr(today, 365));
    setNotes("");
    setError(null);
    setShowForm(true);
  }

  function openEditForm(item: HealthSchedule) {
    setEditingId(item.id);
    setCategory(item.category);
    setTitle(item.title);
    setLastDoneDate(item.last_done_date ?? "");
    setIntervalDays(item.interval_days ? String(item.interval_days) : "");
    setNextDueDate(item.next_due_date);
    setNotes(item.notes ?? "");
    setError(null);
    setShowForm(true);
  }

  function applyPreset(preset: (typeof SCHEDULE_PRESETS)[number]) {
    setCategory(preset.category);
    setTitle(preset.title);
    setIntervalDays(String(preset.intervalDays));
    const base = lastDoneDate || formatLocalDateISO();
    setNextDueDate(addDaysToDateStr(base, preset.intervalDays));
  }

  function handleLastDoneOrIntervalChange(newLastDone: string, newInterval: string) {
    setLastDoneDate(newLastDone);
    setIntervalDays(newInterval);
    const days = Number(newInterval);
    if (newLastDone && Number.isFinite(days) && days > 0) {
      setNextDueDate(addDaysToDateStr(newLastDone, days));
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !nextDueDate) {
      setError("Vui lòng nhập tên lịch và ngày hẹn tiếp theo.");
      return;
    }

    setSaving(true);
    setError(null);

    const parsedInterval = intervalDays.trim() ? Number(intervalDays) : null;
    const payload = {
      pet_id: petId,
      category,
      title: title.trim(),
      last_done_date: lastDoneDate || null,
      next_due_date: nextDueDate,
      interval_days:
        parsedInterval && Number.isFinite(parsedInterval) && parsedInterval > 0
          ? Math.round(parsedInterval)
          : null,
      notes: notes.trim() || null,
    };

    const supabase = createClient();

    if (editingId) {
      const { data, error: updErr } = await supabase
        .from("health_schedules")
        .update(payload)
        .eq("id", editingId)
        .select("*")
        .single();

      if (updErr || !data) {
        setError(updErr?.message || "Không thể cập nhật lịch.");
        setSaving(false);
        return;
      }

      setSchedules((prev) =>
        prev.map((s) => (s.id === editingId ? (data as HealthSchedule) : s))
      );
    } else {
      const { data, error: insErr } = await supabase
        .from("health_schedules")
        .insert({
          ...payload,
          created_by_user_id: currentUserId,
        })
        .select("*")
        .single();

      if (insErr || !data) {
        setError(insErr?.message || "Không thể thêm lịch.");
        setSaving(false);
        return;
      }

      setSchedules((prev) => [...prev, data as HealthSchedule]);
    }

    setSaving(false);
    setShowForm(false);
    setEditingId(null);
    router.refresh();
  }

  async function handleMarkDone(item: HealthSchedule) {
    const today = formatLocalDateISO();
    const interval =
      item.interval_days ?? SCHEDULE_CATEGORY_META[item.category].defaultIntervalDays;
    const newNextDue = addDaysToDateStr(today, interval);

    const confirmed = window.confirm(
      `Đánh dấu đã hoàn thành "${item.title}" hôm nay (${formatDateVi(today)})?\nLịch tiếp theo sẽ tự động chuyển sang ${formatDateVi(newNextDue)} (+${interval} ngày).`
    );
    if (!confirmed) return;

    setBusyId(item.id);
    const supabase = createClient();
    const { data, error: updErr } = await supabase
      .from("health_schedules")
      .update({
        last_done_date: today,
        next_due_date: newNextDue,
      })
      .eq("id", item.id)
      .select("*")
      .single();

    setBusyId(null);

    if (updErr || !data) {
      window.alert(`Không thể cập nhật: ${updErr?.message ?? "Lỗi không xác định"}`);
      return;
    }

    setSchedules((prev) =>
      prev.map((s) => (s.id === item.id ? (data as HealthSchedule) : s))
    );
    router.refresh();
  }

  async function handleDelete(item: HealthSchedule) {
    const ok = window.confirm(`Xóa lịch "${item.title}"?`);
    if (!ok) return;

    setBusyId(item.id);
    const supabase = createClient();
    const { error: delErr } = await supabase
      .from("health_schedules")
      .delete()
      .eq("id", item.id);
    setBusyId(null);

    if (delErr) {
      window.alert(`Không thể xóa: ${delErr.message}`);
      return;
    }

    setSchedules((prev) => prev.filter((s) => s.id !== item.id));
    router.refresh();
  }

  return (
    <section
      id="schedules"
      className="bg-white/95 rounded-[32px] border-2 border-[#F5E6DC] p-5 sm:p-7 shadow-[0_8px_28px_rgba(212,181,255,0.16)] space-y-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#4A3B32] flex items-center gap-2">
            <Syringe className="w-6 h-6 text-[#9B72E8]" />
            Tiêm phòng, Tẩy giun & Nhỏ gáy
          </h2>
          <p className="text-xs sm:text-sm text-[#8B756A]">
            Tự động nhắc trên trang chủ khi sắp đến hạn chăm sóc của {petName}
          </p>
        </div>

        {isAuthenticated && (
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#D4B5FF] hover:bg-[#C39CFF] text-[#4A3B32] font-display font-extrabold text-xs sm:text-sm shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            Thêm lịch chăm sóc
          </button>
        )}
      </div>

      {/* Add / Edit Form */}
      {showForm && isAuthenticated && (
        <form
          onSubmit={handleSave}
          className="p-4 sm:p-5 rounded-3xl bg-[#FFFBF5] border-2 border-[#D4B5FF] space-y-4"
        >
          <div className="flex items-center justify-between">
            <p className="font-display font-extrabold text-sm text-[#4A3B32]">
              {editingId ? "Chỉnh sửa lịch chăm sóc" : "Tạo lịch chăm sóc mới"}
            </p>
          </div>

          {!editingId && (
            <div>
              <p className="text-[11px] font-extrabold uppercase text-[#9C8275] mb-1.5">
                Chọn nhanh mẫu phổ biến:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SCHEDULE_PRESETS.map((preset) => (
                  <button
                    key={preset.title}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="px-3 py-1 rounded-full bg-white hover:bg-[#F3ECFF] border border-[#E6D6FF] text-xs font-bold text-[#5D4585] transition-colors cursor-pointer"
                  >
                    {SCHEDULE_CATEGORY_META[preset.category].emoji} {preset.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Phân loại
              </label>
              <select
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as HealthScheduleCategory;
                  setCategory(nextCat);
                  if (!editingId) {
                    const defDays = String(SCHEDULE_CATEGORY_META[nextCat].defaultIntervalDays);
                    handleLastDoneOrIntervalChange(lastDoneDate, defDays);
                  }
                }}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#D4B5FF]"
              >
                {(Object.keys(SCHEDULE_CATEGORY_META) as HealthScheduleCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {SCHEDULE_CATEGORY_META[key].emoji} {SCHEDULE_CATEGORY_META[key].label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Tên lịch *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={SCHEDULE_CATEGORY_META[category].placeholderTitle}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#D4B5FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Ngày thực hiện gần nhất
              </label>
              <input
                type="date"
                value={lastDoneDate}
                onChange={(e) => handleLastDoneOrIntervalChange(e.target.value, intervalDays)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#D4B5FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Chu kỳ lặp lại (ngày) — để trống nếu 1 lần
              </label>
              <input
                type="number"
                min="1"
                max="3650"
                value={intervalDays}
                onChange={(e) => handleLastDoneOrIntervalChange(lastDoneDate, e.target.value)}
                placeholder="30 (tháng), 90 (3 tháng), 365 (năm)"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#D4B5FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Ngày hẹn tiếp theo *
              </label>
              <input
                type="date"
                required
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-bold focus:outline-none focus:ring-2 focus:ring-[#D4B5FF]"
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#6E5A4F] mb-1">
                Ghi chú (loại thuốc, phòng khám...)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ví dụ: Loại thuốc, liều lượng, phản ứng sau tiêm..."
                className="w-full px-3.5 py-2.5 rounded-2xl bg-white border border-[#F0DDD0] text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#D4B5FF]"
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
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="px-4 py-2 rounded-2xl bg-[#F3ECE6] text-xs font-bold text-[#6E5A4F] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-2xl bg-[#D4B5FF] hover:bg-[#C39CFF] text-xs font-extrabold text-[#4A3B32] cursor-pointer disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingId ? "Cập nhật lịch" : "Lưu lịch"}
            </button>
          </div>
        </form>
      )}

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => setCategoryFilter("all")}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 cursor-pointer transition-colors ${
            categoryFilter === "all"
              ? "bg-[#4A3B32] text-white"
              : "bg-[#F7F1EB] text-[#6E5A4F] hover:bg-[#EFE4DB]"
          }`}
        >
          Tất cả ({schedules.length})
        </button>
        {(Object.keys(SCHEDULE_CATEGORY_META) as HealthScheduleCategory[]).map((key) => {
          const meta = SCHEDULE_CATEGORY_META[key];
          const count = schedules.filter((s) => s.category === key).length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setCategoryFilter(key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border transition-all cursor-pointer ${
                categoryFilter === key
                  ? "border-[#4A3B32] text-[#4A3B32]"
                  : "border-transparent text-[#6E5A4F] hover:opacity-100 opacity-85"
              }`}
              style={{
                backgroundColor: categoryFilter === key ? meta.bg : "#F7F1EB",
              }}
            >
              {meta.emoji} {meta.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Schedules Grid */}
      {filteredSchedules.length === 0 ? (
        <div className="rounded-3xl border-2 border-dashed border-[#E8D5C8] bg-[#FFFBF5] p-8 text-center space-y-2">
          <p className="font-display font-extrabold text-base text-[#4A3B32]">
            Chưa có lịch tiêm phòng hay tẩy giun nào
          </p>
          <p className="text-xs sm:text-sm text-[#8B756A]">
            {isAuthenticated
              ? "Thêm lịch tiêm vaccine, tẩy giun hoặc nhỏ gáy để website tự nhắc gia đình trước 7 ngày!"
              : "Gia đình sẽ cập nhật lịch chăm sóc định kỳ của bé mèo tại đây."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredSchedules.map((item) => {
            const meta = SCHEDULE_CATEGORY_META[item.category];
            const urgency = isClient ? getScheduleUrgency(item.next_due_date) : null;
            const isBusy = busyId === item.id;

            return (
              <div
                key={item.id}
                className="rounded-3xl border-2 p-4 flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm"
                style={{
                  backgroundColor: meta.bg,
                  borderColor:
                    urgency?.status === "overdue"
                      ? "#FF8FA3"
                      : urgency?.status === "due-soon"
                        ? "#F59E0B"
                        : meta.border,
                }}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-9 h-9 rounded-2xl bg-white/90 flex items-center justify-center text-lg shrink-0 shadow-2xs">
                        {meta.emoji}
                      </span>
                      <div className="min-w-0">
                        <p
                          className="text-[11px] font-extrabold uppercase tracking-wide"
                          style={{ color: meta.text }}
                        >
                          {meta.label} • {formatIntervalVi(item.interval_days)}
                        </p>
                        <h3 className="font-display font-extrabold text-base text-[#4A3B32] leading-snug">
                          {item.title}
                        </h3>
                      </div>
                    </div>

                    {urgency && (
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
                          urgency.status === "overdue"
                            ? "bg-[#FFE0E6] text-[#B53D56] border border-[#FF9EAA]"
                            : urgency.status === "due-soon"
                              ? "bg-[#FEF3C7] text-[#92400E] border border-[#FCD34D]"
                              : "bg-white/90 text-[#6E5A4F]"
                        }`}
                      >
                        {urgency.label}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-[#5C4B42] pt-1">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 opacity-75" />
                      Hẹn tới: <strong className="text-[#4A3B32]">{formatDateVi(item.next_due_date)}</strong>
                    </span>
                    {item.last_done_date && (
                      <span className="inline-flex items-center gap-1 opacity-80">
                        <CalendarCheck2 className="w-3.5 h-3.5" />
                        Lần trước: {formatDateVi(item.last_done_date)}
                      </span>
                    )}
                  </div>

                  {item.notes && (
                    <p className="text-xs text-[#6E5A4F] bg-white/65 rounded-2xl px-3 py-2 leading-relaxed">
                      {item.notes}
                    </p>
                  )}
                </div>

                {currentUserId && item.created_by_user_id === currentUserId && (
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-black/5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleMarkDone(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white hover:bg-[#E8FAF3] text-xs font-extrabold text-[#2D6A4F] shadow-2xs transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      Đã hoàn thành
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        title="Sửa lịch"
                        className="p-1.5 rounded-xl bg-white/70 hover:bg-white text-[#6E5A4F] transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDelete(item)}
                        title="Xóa lịch"
                        className="p-1.5 rounded-xl bg-white/70 hover:bg-[#FFF0F3] text-[#8B756A] hover:text-[#D94A6B] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
