import assert from "node:assert/strict";
import {
  calculateCalendarDuration,
  calculateNextBirthday,
  formatDurationVi,
} from "../src/lib/date-utils.ts";
import { normalizeTagSlug } from "../src/lib/slug-utils.ts";

// 1. Exact calendar duration: normal case
{
  const dur = calculateCalendarDuration("2024-03-15", new Date(2026, 11, 30)); // Dec 30, 2026
  assert.ok(dur);
  assert.equal(dur.years, 2);
  assert.equal(dur.months, 9);
  assert.equal(dur.days, 15);
  assert.equal(dur.isFuture, false);
  assert.equal(formatDurationVi(dur), "2 năm 9 tháng 15 ngày");
}

// 2. Borrow days across month boundary (March 5 vs Jan 28 -> 1 month + days from Feb)
{
  const dur = calculateCalendarDuration("2025-01-28", new Date(2025, 2, 5)); // Mar 5, 2025 (non-leap)
  assert.ok(dur);
  assert.equal(dur.years, 0);
  assert.equal(dur.months, 1);
  assert.equal(dur.days, 5); // 28 days in Feb 2025: 5 - 28 + 28 = 5
}

// 3. Birthday today
{
  const b = calculateNextBirthday("2024-12-30", new Date(2026, 11, 30));
  assert.ok(b);
  assert.equal(b.isBirthdayToday, true);
  assert.equal(b.daysUntil, 0);
  assert.equal(b.turningAge, 2);
}

// 4. Birthday already passed this year -> wraps to next year
{
  const b = calculateNextBirthday("2024-01-10", new Date(2026, 11, 30));
  assert.ok(b);
  assert.equal(b.isBirthdayToday, false);
  assert.equal(b.daysUntil, 11);
  assert.equal(b.turningAge, 3);
}

// 5. Leap year birthday Feb 29 in non-leap year
{
  const b = calculateNextBirthday("2024-02-29", new Date(2025, 1, 20)); // Feb 20, 2025
  assert.ok(b);
  assert.equal(b.daysUntil, 8); // Feb 28, 2025
  assert.equal(b.turningAge, 1);
}

// 6. Vietnamese tag normalization
{
  assert.equal(normalizeTagSlug("#Lần đầu tiên!"), "lan-dau-tien");
  assert.equal(normalizeTagSlug("Đi chơi công viên"), "di-choi-cong-vien");
  assert.equal(normalizeTagSlug("Sức khỏe"), "suc-khoe");
}

console.log("All date & slug utility tests passed!");
