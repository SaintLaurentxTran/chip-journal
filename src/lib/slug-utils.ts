export function normalizeTagSlug(raw: string): string {
  return raw
    .trim()
    .replace(/^#+/, "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function normalizePetSlug(raw: string): string {
  const base = normalizeTagSlug(raw);
  return base || "my-cat";
}

const TAG_PALETTE = [
  "#FFB5C2",
  "#FFD6A5",
  "#A8E6CF",
  "#D4B5FF",
  "#BAE6FD",
  "#FDE68A",
  "#FBCFE8",
];

export function pickTagColor(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) % TAG_PALETTE.length;
  }
  return TAG_PALETTE[Math.abs(hash) % TAG_PALETTE.length];
}
