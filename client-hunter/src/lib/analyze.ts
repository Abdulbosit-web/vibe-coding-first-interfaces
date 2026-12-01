export type SiteIssue =
  | "NO_WEBSITE"
  | "SITE_UNAVAILABLE"
  | "NO_HTTPS"
  | "NO_MOBILE_VIEWPORT"
  | "OLD_MARKUP"
  | "NO_DESCRIPTION"
  | "NO_MENU_OR_PRICES"
  | "NO_CATALOG"
  | "NO_CONTACTS"
  | "NO_ONLINE_BOOKING";

export type SiteAnalysis = {
  checkedAt: string;
  hasWebsite: boolean;
  reachable: boolean;
  https: boolean;
  httpStatus: number | null;
  title: string;
  hasMobileViewport: boolean;
  hasDoctype: boolean;
  hasMenuOrPrices: boolean;
  hasCatalog: boolean;
  hasContacts: boolean;
  hasOnlineBooking: boolean;
  instagramLinked: boolean;
  modernity: number; // 0–100, эвристика по разметке
  issues: SiteIssue[];
};

const MENU_RE = /меню|menu|прайс|цен[аыу]|price|preis|narx/i;
const CATALOG_RE = /каталог|catalog|katalog|товар|product|sortiment|shop\b/i;
const BOOKING_RE = /записат|запись|онлайн-?запис|booking|book now|termin|dikidi|yclients|altegio|reserv/i;
const PHONE_RE = /tel:|\+?\d[\d\s()-]{8,}\d/;

/**
 * Чистая функция: разбирает HTML уже скачанной страницы.
 * Сеть здесь не трогается, поэтому её легко тестировать.
 */
export function analyzeHtml(
  html: string,
  meta: { https: boolean; httpStatus: number | null; reachable: boolean; checkedAt?: string },
): SiteAnalysis {
  const hasDoctype = /<!doctype html>/i.test(html);
  const hasMobileViewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1] ?? "").trim();
  const hasDescription = /<meta[^>]+name=["']description["'][^>]*content=["'][^"']+["']/i.test(html);
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/g, " ");
  const hasMenuOrPrices = MENU_RE.test(text);
  const hasCatalog = CATALOG_RE.test(text);
  const hasOnlineBooking = BOOKING_RE.test(text);
  const hasContacts = PHONE_RE.test(html) || /mailto:/i.test(html);
  const instagramLinked = /instagram\.com\//i.test(html);
  const modernity = Math.round(
    (hasDoctype ? 25 : 0) + (hasMobileViewport ? 35 : 0) + (hasDescription ? 15 : 0) +
      (meta.https ? 25 : 0),
  );

  const issues: SiteIssue[] = [];
  if (!meta.reachable) issues.push("SITE_UNAVAILABLE");
  if (meta.reachable && !meta.https) issues.push("NO_HTTPS");
  if (meta.reachable && !hasMobileViewport) issues.push("NO_MOBILE_VIEWPORT");
  if (meta.reachable && !hasDoctype) issues.push("OLD_MARKUP");
  if (meta.reachable && !hasDescription) issues.push("NO_DESCRIPTION");
  if (meta.reachable && !hasMenuOrPrices) issues.push("NO_MENU_OR_PRICES");
  if (meta.reachable && !hasCatalog) issues.push("NO_CATALOG");
  if (meta.reachable && !hasContacts) issues.push("NO_CONTACTS");
  if (meta.reachable && !hasOnlineBooking) issues.push("NO_ONLINE_BOOKING");

  return {
    checkedAt: meta.checkedAt ?? new Date().toISOString(),
    hasWebsite: true,
    reachable: meta.reachable,
    https: meta.https,
    httpStatus: meta.httpStatus,
    title,
    hasMobileViewport,
    hasDoctype,
    hasMenuOrPrices,
    hasCatalog,
    hasContacts,
    hasOnlineBooking,
    instagramLinked,
    modernity,
    issues,
  };
}

export function noWebsiteAnalysis(instagram: string): SiteAnalysis {
  return {
    checkedAt: new Date().toISOString(),
    hasWebsite: false,
    reachable: false,
    https: false,
    httpStatus: null,
    title: "",
    hasMobileViewport: false,
    hasDoctype: false,
    hasMenuOrPrices: false,
    hasCatalog: false,
    hasContacts: false,
    hasOnlineBooking: false,
    instagramLinked: Boolean(instagram),
    modernity: 0,
    issues: ["NO_WEBSITE"],
  };
}

const MAX_BYTES = 1_500_000;

/** Один запрос к сайту самой компании (URL из импорта). Без обхода защит и без CAPTCHA. */
export async function analyzeWebsite(url: string, instagram = ""): Promise<SiteAnalysis> {
  if (!url) return noWebsiteAnalysis(instagram);
  const target = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  const https = target.startsWith("https://");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(target, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: { "user-agent": "ClientHunterAI/0.1 (site-quality-check)", accept: "text/html" },
    });
    const reader = res.body?.getReader();
    let received = 0;
    const chunks: Uint8Array[] = [];
    while (reader) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      received += value.byteLength;
      chunks.push(value);
      if (received > MAX_BYTES) break;
    }
    const html = Buffer.concat(chunks).toString("utf8");
    const finalHttps = res.url.startsWith("https://");
    return analyzeHtml(html, { https: finalHttps, httpStatus: res.status, reachable: res.ok });
  } catch {
    return analyzeHtml("", { https, httpStatus: null, reachable: false });
  } finally {
    clearTimeout(timer);
  }
}
