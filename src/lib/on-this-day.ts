import type { PostWithRelations } from "@/src/types/database";

export interface OnThisDayMemory {
  post: PostWithRelations;
  kind: "year" | "month";
  amount: number; // e.g., 1 year ago, or 3 months ago
  label: string;
}

function getLocalYMD(dateInput: string | Date): { year: number; month: number; day: number } | null {
  if (typeof dateInput === "string") {
    // Handle YYYY-MM-DD or ISO timestamps in local time
    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateInput.trim());
    if (dateOnlyMatch) {
      return {
        year: Number(dateOnlyMatch[1]),
        month: Number(dateOnlyMatch[2]),
        day: Number(dateOnlyMatch[3]),
      };
    }
    const parsed = new Date(dateInput);
    if (Number.isNaN(parsed.getTime())) return null;
    return {
      year: parsed.getFullYear(),
      month: parsed.getMonth() + 1,
      day: parsed.getDate(),
    };
  }

  return {
    year: dateInput.getFullYear(),
    month: dateInput.getMonth() + 1,
    day: dateInput.getDate(),
  };
}

function daysInMonth(year: number, month1Based: number): number {
  return new Date(year, month1Based, 0).getDate();
}

/**
 * Finds posts that happened "On This Day" in previous years (X năm trước)
 * OR exact months ago within the first year (X tháng trước, 1..11 months).
 */
export function findOnThisDayMemories(
  posts: PostWithRelations[],
  now: Date = new Date()
): OnThisDayMemory[] {
  const today = getLocalYMD(now);
  if (!today) return [];

  const todayLastDay = daysInMonth(today.year, today.month);
  const matches: OnThisDayMemory[] = [];

  for (const post of posts) {
    const mem = getLocalYMD(post.memory_date);
    if (!mem) continue;

    const totalMonthsDiff = (today.year - mem.year) * 12 + (today.month - mem.month);
    if (totalMonthsDiff <= 0) continue;

    // Day match: exact day OR clamped end-of-month (e.g., mem on 31st matches today if today is last day of a shorter month)
    const effectiveMemDay = Math.min(mem.day, todayLastDay);
    if (effectiveMemDay !== today.day) continue;

    if (totalMonthsDiff % 12 === 0) {
      const years = totalMonthsDiff / 12;
      matches.push({
        post,
        kind: "year",
        amount: years,
        label: `Ngày này ${years} năm trước`,
      });
    } else if (totalMonthsDiff >= 1 && totalMonthsDiff <= 11) {
      matches.push({
        post,
        kind: "month",
        amount: totalMonthsDiff,
        label: `Tròn ${totalMonthsDiff} tháng trước`,
      });
    }
  }

  // Sort: yearly memories first (most years ago first), then monthly memories (oldest month first)
  return matches.sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "year" ? -1 : 1;
    return b.amount - a.amount;
  });
}
