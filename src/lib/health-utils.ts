import type { HealthSchedule } from "@/src/types/health";

export type ScheduleStatus = "overdue" | "due-soon" | "upcoming";

export interface ScheduleUrgency {
  daysRemaining: number;
  status: ScheduleStatus;
  label: string;
}

function parseDateOnlyLocal(dateStr: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return new Date(year, month - 1, day);
}

export function formatLocalDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Adds `days` to a YYYY-MM-DD string and returns a new YYYY-MM-DD string.
 */
export function addDaysToDateStr(dateStr: string, days: number): string {
  const base = parseDateOnlyLocal(dateStr) ?? new Date();
  const next = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return formatLocalDateISO(next);
}

/**
 * Evaluates how urgent a health schedule is relative to `now`.
 * - overdue: daysRemaining < 0
 * - due-soon: 0 <= daysRemaining <= soonThresholdDays (default 7)
 * - upcoming: daysRemaining > soonThresholdDays
 */
export function getScheduleUrgency(
  nextDueDateStr: string,
  now: Date = new Date(),
  soonThresholdDays: number = 7
): ScheduleUrgency {
  const due = parseDateOnlyLocal(nextDueDateStr);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (!due) {
    return {
      daysRemaining: 999,
      status: "upcoming",
      label: "Chưa rõ hạn",
    };
  }

  const msPerDay = 24 * 60 * 60 * 1000;
  const daysRemaining = Math.round((due.getTime() - today.getTime()) / msPerDay);

  if (daysRemaining < 0) {
    return {
      daysRemaining,
      status: "overdue",
      label: `Quá hạn ${Math.abs(daysRemaining)} ngày`,
    };
  }

  if (daysRemaining === 0) {
    return {
      daysRemaining: 0,
      status: "due-soon",
      label: "Đến hạn hôm nay!",
    };
  }

  if (daysRemaining <= soonThresholdDays) {
    return {
      daysRemaining,
      status: "due-soon",
      label: `Còn ${daysRemaining} ngày`,
    };
  }

  return {
    daysRemaining,
    status: "upcoming",
    label: `Còn ${daysRemaining} ngày`,
  };
}

/**
 * Filters schedules that are overdue or due within `withinDays` (default 7 days).
 */
export function getUrgentSchedules(
  schedules: HealthSchedule[],
  now: Date = new Date(),
  withinDays: number = 7
): Array<{ schedule: HealthSchedule; urgency: ScheduleUrgency }> {
  return schedules
    .map((schedule) => ({
      schedule,
      urgency: getScheduleUrgency(schedule.next_due_date, now, withinDays),
    }))
    .filter(({ urgency }) => urgency.status === "overdue" || urgency.status === "due-soon")
    .sort((a, b) => a.urgency.daysRemaining - b.urgency.daysRemaining);
}

export function formatVnd(amount: number | null | undefined): string | null {
  if (amount === null || amount === undefined) return null;
  return `${amount.toLocaleString("vi-VN")} ₫`;
}

export function formatIntervalVi(days: number | null | undefined): string {
  if (!days || days <= 0) return "Một lần";
  if (days === 365 || days === 366) return "Mỗi năm";
  if (days % 30 === 0 && days <= 360) {
    const months = days / 30;
    return months === 1 ? "Mỗi tháng" : `Mỗi ${months} tháng`;
  }
  if (days % 7 === 0 && days < 30) {
    const weeks = days / 7;
    return weeks === 1 ? "Mỗi tuần" : `Mỗi ${weeks} tuần`;
  }
  return `Mỗi ${days} ngày`;
}
