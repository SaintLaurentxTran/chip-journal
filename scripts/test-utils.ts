import assert from "node:assert/strict";
import {
  calculateCalendarDuration,
  calculateNextBirthday,
  formatDurationVi,
} from "../src/lib/date-utils.ts";
import { normalizeTagSlug } from "../src/lib/slug-utils.ts";
import {
  addDaysToDateStr,
  formatIntervalVi,
  getScheduleUrgency,
  getUrgentSchedules,
} from "../src/lib/health-utils.ts";
import { parseByteRange } from "../src/lib/range-utils.ts";
import { findOnThisDayMemories } from "../src/lib/on-this-day.ts";
import { getVietnamDateISO } from "../src/lib/vietnam-time.ts";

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
  assert.equal(dur.days, 5);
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
  const b = calculateNextBirthday("2024-02-29", new Date(2025, 1, 20));
  assert.ok(b);
  assert.equal(b.daysUntil, 8);
  assert.equal(b.turningAge, 1);
}

// 6. Vietnamese tag normalization
{
  assert.equal(normalizeTagSlug("#Lần đầu tiên!"), "lan-dau-tien");
  assert.equal(normalizeTagSlug("Đi chơi công viên"), "di-choi-cong-vien");
  assert.equal(normalizeTagSlug("Sức khỏe"), "suc-khoe");
}

// 7. Phase 2 Health Schedule utilities
{
  assert.equal(addDaysToDateStr("2026-12-30", 30), "2027-01-29");
  assert.equal(addDaysToDateStr("2026-12-30", 365), "2027-12-30");

  const refNow = new Date(2026, 11, 30); // Dec 30, 2026
  assert.equal(getScheduleUrgency("2026-12-27", refNow).status, "overdue");
  assert.equal(getScheduleUrgency("2026-12-27", refNow).daysRemaining, -3);
  assert.equal(getScheduleUrgency("2026-12-30", refNow).status, "due-soon");
  assert.equal(getScheduleUrgency("2027-01-05", refNow).status, "due-soon");
  assert.equal(getScheduleUrgency("2027-01-10", refNow).status, "upcoming");

  const urgent = getUrgentSchedules(
    [
      {
        id: "1",
        pet_id: "p",
        category: "flea",
        title: "Nhỏ gáy",
        last_done_date: "2026-11-30",
        next_due_date: "2027-01-03",
        interval_days: 30,
        notes: null,
        created_at: "",
        updated_at: "",
      },
      {
        id: "2",
        pet_id: "p",
        category: "vaccine",
        title: "4 bệnh",
        last_done_date: "2025-12-25",
        next_due_date: "2026-12-25",
        interval_days: 365,
        notes: null,
        created_at: "",
        updated_at: "",
      },
      {
        id: "3",
        pet_id: "p",
        category: "deworm",
        title: "Tẩy giun",
        last_done_date: "2026-12-01",
        next_due_date: "2027-03-01",
        interval_days: 90,
        notes: null,
        created_at: "",
        updated_at: "",
      },
    ],
    refNow,
    7
  );
  assert.equal(urgent.length, 2);
  assert.equal(urgent[0].schedule.id, "2"); // Overdue comes first
  assert.equal(urgent[1].schedule.id, "1");

  assert.equal(formatIntervalVi(30), "Mỗi tháng");
  assert.equal(formatIntervalVi(90), "Mỗi 3 tháng");
  assert.equal(formatIntervalVi(365), "Mỗi năm");
  assert.equal(formatIntervalVi(null), "Một lần");
}

// 8. HTTP Range header parsing for HD video streaming
{
  const tenMb = 10 * 1024 * 1024;
  const chunk = 2 * 1024 * 1024;

  // Open-ended range capped at chunk size
  const r1 = parseByteRange("bytes=0-", tenMb, chunk);
  assert.equal(r1.valid, true);
  if (r1.valid) {
    assert.equal(r1.status, 206);
    assert.equal(r1.start, 0);
    assert.equal(r1.end, chunk - 1);
  }

  // Explicit small range preserved
  const r2 = parseByteRange("bytes=100-599", tenMb, chunk);
  assert.equal(r2.valid, true);
  if (r2.valid) {
    assert.equal(r2.status, 206);
    assert.equal(r2.start, 100);
    assert.equal(r2.end, 599);
  }

  // Near end of file clamped to fileSize - 1
  const r3 = parseByteRange(`bytes=${tenMb - 500}-`, tenMb, chunk);
  assert.equal(r3.valid, true);
  if (r3.valid) {
    assert.equal(r3.start, tenMb - 500);
    assert.equal(r3.end, tenMb - 1);
  }

  // Suffix range
  const r4 = parseByteRange("bytes=-1024", tenMb, chunk);
  assert.equal(r4.valid, true);
  if (r4.valid) {
    assert.equal(r4.start, tenMb - 1024);
    assert.equal(r4.end, tenMb - 1);
  }

  // Out of bounds range -> invalid (416)
  const r5 = parseByteRange(`bytes=${tenMb + 10}-`, tenMb, chunk);
  assert.equal(r5.valid, false);

  // Small file without Range header -> 200 full
  const r6 = parseByteRange(null, 1024, chunk);
  assert.equal(r6.valid, true);
  if (r6.valid) {
    assert.equal(r6.status, 200);
    assert.equal(r6.start, 0);
    assert.equal(r6.end, 1023);
  }
}

// 9. Phase 3 On This Day (yearly + monthly + end-of-month clamping)
{
  const makePost = (id: string, memoryDate: string) => ({
    id,
    pet_id: "pet-1",
    author_member_id: null,
    created_by_user_id: null,
    caption: id,
    memory_date: memoryDate,
    created_at: memoryDate,
    updated_at: memoryDate,
    author: null,
    media: [],
    tags: [],
    reactions: { paw: 0, heart: 0, laugh: 0 },
    comments: [],
  });

  // Today: Dec 31, 2026
  const dec31 = new Date(2026, 11, 31);
  const res1 = findOnThisDayMemories(
    [
      makePost("today", "2026-12-31"),
      makePost("one-month-clamped", "2026-11-30"), // Nov has 30 days -> not matched on Dec 31 (only 31->30 clamps)
      makePost("two-months", "2026-10-31"),
      makePost("one-year", "2025-12-31"),
    ],
    dec31
  );
  assert.equal(res1.length, 2);
  assert.equal(res1[0].post.id, "one-year");
  assert.equal(res1[0].label, "Ngày này 1 năm trước");
  assert.equal(res1[1].post.id, "two-months");
  assert.equal(res1[1].label, "Tròn 2 tháng trước");

  // End-of-month clamping: Oct 31 memory shown on Nov 30 (last day of shorter month)
  const nov30 = new Date(2026, 10, 30);
  const res2 = findOnThisDayMemories([makePost("oct-31", "2026-10-31")], nov30);
  assert.equal(res2.length, 1);
  assert.equal(res2[0].label, "Tròn 1 tháng trước");
}

// 10. Upgrade 3.5 Vietnam timezone date conversion (UTC+7)
{
  // 2026-12-31 18:00:00 UTC is 2027-01-01 01:00:00 Vietnam time!
  const lateUtc = new Date(Date.UTC(2026, 11, 31, 18, 0, 0));
  assert.equal(getVietnamDateISO(lateUtc), "2027-01-01");

  // 2026-12-31 01:00:00 UTC is 2026-12-31 08:00:00 Vietnam time (Cron schedule)
  const cronUtc = new Date(Date.UTC(2026, 11, 31, 1, 0, 0));
  assert.equal(getVietnamDateISO(cronUtc), "2026-12-31");
}

console.log("All Phase 1, 2, 3, Range & Upgrade 3.5 utility tests passed!");
