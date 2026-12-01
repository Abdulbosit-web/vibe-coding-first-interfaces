export const CATEGORIES = ["RESTAURANT", "BEAUTY", "SHOP", "SERVICE", "OTHER"] as const;
export type Category = (typeof CATEGORIES)[number];

const CATEGORY_ALIASES: Record<string, Category> = {
  restaurant: "RESTAURANT", ресторан: "RESTAURANT", кафе: "RESTAURANT", кафе_ресторан: "RESTAURANT",
  cafe: "RESTAURANT", суши: "RESTAURANT", доставка: "RESTAURANT", food: "RESTAURANT",
  beauty: "BEAUTY", салон: "BEAUTY", "салон красоты": "BEAUTY", маникюр: "BEAUTY", барбершоп: "BEAUTY",
  shop: "SHOP", магазин: "SHOP", store: "SHOP", retail: "SHOP",
  service: "SERVICE", услуги: "SERVICE", услуга: "SERVICE", студия: "SERVICE",
};

export function normalizeCategory(raw: string): Category {
  const key = raw.trim().toLowerCase();
  if (!key) return "OTHER";
  return CATEGORY_ALIASES[key] ?? "OTHER";
}

export function normalizeText(s: string): string {
  return s.trim().toLowerCase().replace(/[«»"'`]/g, "").replace(/\s+/g, " ");
}

export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("8")) return "7" + digits.slice(1);
  if (digits.length === 10) return "7" + digits;
  return digits;
}

/** Полный URL для проверки сайта (со схемой, путём и портом). Пустая строка — сайта нет. */
export function toSiteUrl(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  return /^https?:\/\//i.test(s) ? s : `https://${s}`;
}

export function normalizeWebsite(raw: string): string {
  const s = raw.trim();
  if (!s) return "";
  const withScheme = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

/** Ключ дедупликации: название + город + (телефон или домен). Одинаковый ключ — одна компания. */
export function dedupKey(p: { name: string; city: string; phone: string; website: string }): string {
  const contact = normalizePhone(p.phone) || normalizeWebsite(p.website) || "-";
  return [normalizeText(p.name), normalizeText(p.city), contact].join("|");
}
