export interface CalendarDuration {
  years: number;
  months: number;
  days: number;
  totalDays: number;
  isFuture: boolean;
}

export interface BirthdayCountdown {
  daysUntil: number;
  turningAge: number;
  isBirthdayToday: boolean;
  nextBirthdayDate: Date;
}

function parseDateOnly(dateStr: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function daysInMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

function toMidnightLocal(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Computes exact calendar duration (X years, Y months, Z days) between a YYYY-MM-DD start date and `now`.
 */
export function calculateCalendarDuration(
  startDateStr: string | null | undefined,
  now: Date = new Date()
): CalendarDuration | null {
  if (!startDateStr) return null;
  const parsed = parseDateOnly(startDateStr);
  if (!parsed) return null;

  const start = new Date(parsed.year, parsed.month - 1, parsed.day);
  const today = toMidnightLocal(now);

  const msPerDay = 24 * 60 * 60 * 1000;
  const diffDays = Math.round((today.getTime() - start.getTime()) / msPerDay);

  if (diffDays < 0) {
    return {
      years: 0,
      months: 0,
      days: Math.abs(diffDays),
      totalDays: 0,
      isFuture: true,
    };
  }

  let years = today.getFullYear() - parsed.year;
  let months = today.getMonth() + 1 - parsed.month;
  let days = today.getDate() - parsed.day;

  if (days < 0) {
    months -= 1;
    // Days in the month preceding `today`
    const prevMonthYear = today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear();
    const prevMonth = today.getMonth() === 0 ? 12 : today.getMonth();
    days += daysInMonth(prevMonthYear, prevMonth);
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    years,
    months,
    days,
    totalDays: diffDays,
    isFuture: false,
  };
}

/**
 * Computes days until next birthday and the age the pet will turn.
 * Handles Feb 29 birthdays gracefully (celebrates on Feb 28 in non-leap years).
 */
export function calculateNextBirthday(
  birthDateStr: string | null | undefined,
  now: Date = new Date()
): BirthdayCountdown | null {
  if (!birthDateStr) return null;
  const parsed = parseDateOnly(birthDateStr);
  if (!parsed) return null;

  const today = toMidnightLocal(now);
  const currentYear = today.getFullYear();

  const makeBirthdayInYear = (yr: number) => {
    const maxDay = daysInMonth(yr, parsed.month);
    const day = Math.min(parsed.day, maxDay);
    return new Date(yr, parsed.month - 1, day);
  };

  let nextBirthday = makeBirthdayInYear(currentYear);
  const msPerDay = 24 * 60 * 60 * 1000;
  let daysUntil = Math.round((nextBirthday.getTime() - today.getTime()) / msPerDay);

  if (daysUntil < 0) {
    nextBirthday = makeBirthdayInYear(currentYear + 1);
    daysUntil = Math.round((nextBirthday.getTime() - today.getTime()) / msPerDay);
  }

  const turningAge = Math.max(0, nextBirthday.getFullYear() - parsed.year);

  return {
    daysUntil,
    turningAge,
    isBirthdayToday: daysUntil === 0,
    nextBirthdayDate: nextBirthday,
  };
}

export function formatDurationVi(duration: CalendarDuration): string {
  const parts: string[] = [];
  if (duration.years > 0) parts.push(`${duration.years} năm`);
  if (duration.months > 0 || duration.years > 0) parts.push(`${duration.months} tháng`);
  parts.push(`${duration.days} ngày`);
  return parts.join(" ");
}

export function formatDateVi(dateStr: string | null | undefined): string {
  if (!dateStr) return "";
  const parsed = parseDateOnly(dateStr);
  if (parsed) {
    return `${String(parsed.day).padStart(2, "0")}/${String(parsed.month).padStart(2, "0")}/${parsed.year}`;
  }
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatMonthYearVi(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return "Không rõ thời gian";
  const month = d.getMonth() + 1;
  const year = d.getFullYear();
  return `Tháng ${month}, ${year}`;
}

export function formatAgeAtMemory(
  birthDateStr: string | null | undefined,
  memoryDateStr: string
): string | null {
  if (!birthDateStr) return null;
  const memDate = new Date(memoryDateStr);
  if (Number.isNaN(memDate.getTime())) return null;
  const dur = calculateCalendarDuration(birthDateStr, memDate);
  if (!dur || dur.isFuture) return null;

  if (dur.years > 0 && dur.months > 0) {
    return `${dur.years} tuổi ${dur.months} tháng`;
  }
  if (dur.years > 0) {
    return `${dur.years} tuổi`;
  }
  if (dur.months > 0) {
    return `${dur.months} tháng tuổi`;
  }
  return `${Math.max(1, dur.days)} ngày tuổi`;
}

export function formatVideoDuration(durationMs: number | null | undefined): string | null {
  if (!durationMs || durationMs <= 0) return null;
  const totalSeconds = Math.round(durationMs / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}
