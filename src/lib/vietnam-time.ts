/**
 * Returns a Date representing the current wall-clock date in Vietnam (UTC+7 / Asia/Ho_Chi_Minh),
 * safe to pass into calendar date utilities even when running on a UTC Vercel server.
 */
export function getVietnamDate(referenceUtc: Date = new Date()): Date {
  // Vietnam has no daylight saving time (always UTC+7)
  const vnMs = referenceUtc.getTime() + 7 * 60 * 60 * 1000;
  const shifted = new Date(vnMs);
  return new Date(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate(),
    shifted.getUTCHours(),
    shifted.getUTCMinutes(),
    shifted.getUTCSeconds()
  );
}

export function getVietnamDateISO(referenceUtc: Date = new Date()): string {
  const vn = getVietnamDate(referenceUtc);
  const y = vn.getFullYear();
  const m = String(vn.getMonth() + 1).padStart(2, "0");
  const d = String(vn.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
