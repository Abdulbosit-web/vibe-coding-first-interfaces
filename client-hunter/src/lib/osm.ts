import { dedupKey, normalizePhone, normalizeWebsite, toSiteUrl, type Category } from "./normalize";

/** Найденная компания до сохранения в базу. */
export type Candidate = {
  name: string;
  category: Category;
  country: string;
  region: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  instagram: string;
  telegram: string;
  whatsapp: string;
  source: "OSM" | "GOOGLE" | "IMPORT";
  sourceId: string;
  dedupKey: string;
};

// Какие теги OpenStreetMap относятся к категориям бизнеса.
export const OSM_FILTERS: Record<Exclude<Category, "OTHER">, string[]> = {
  RESTAURANT: ['["amenity"~"^(restaurant|cafe|fast_food|bar|pub|food_court|ice_cream)$"]'],
  BEAUTY: ['["shop"~"^(beauty|hairdresser|cosmetics|massage|tattoo|nails)$"]', '["amenity"="spa"]', '["leisure"="sauna"]'],
  SHOP: ['["shop"]["shop"!~"^(beauty|hairdresser|cosmetics|massage|tattoo|nails|vacant)$"]'],
  SERVICE: ['["craft"]', '["office"~"^(company|lawyer|estate_agent|travel_agent|insurance|accountant|it)$"]', '["amenity"~"^(dentist|clinic|veterinary|car_wash|driving_school|language_school)$"]', '["shop"="car_repair"]'],
};

export function buildOverpassQuery(areaId: number, category: Exclude<Category, "OTHER">, limit: number): string {
  const parts = OSM_FILTERS[category].map((f) => `nwr${f}["name"](area.a);`).join("");
  return `[out:json][timeout:40];area(id:${areaId})->.a;(${parts});out center tags ${Math.max(1, Math.min(limit, 1000))};`;
}

type OsmEl = { type: string; id: number; tags?: Record<string, string> };

function pick(t: Record<string, string>, ...keys: string[]) {
  for (const k of keys) if (t[k]) return t[k].split(";")[0].trim();
  return "";
}

function instagramOf(t: Record<string, string>) {
  const v = pick(t, "contact:instagram", "instagram");
  if (!v) return "";
  const m = v.match(/instagram\.com\/([^/?#]+)/i);
  return (m ? m[1] : v).replace(/^@/, "");
}

/** Чистое преобразование ответа Overpass в кандидатов. Без названия — пропуск. */
export function mapOsmElements(
  els: OsmEl[],
  ctx: { category: Exclude<Category, "OTHER">; city: string; region: string; country: string },
): Candidate[] {
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const el of els) {
    const t = el.tags ?? {};
    const name = (t.name ?? "").trim();
    if (!name) continue;
    if (t.disused || t["disused:shop"] || t["abandoned"]) continue;
    // сетевые бренды (Yves Rocher, KFC…) сайт у фрилансера не закажут
    if (t["brand:wikidata"] || t["brand"]) continue;
    const phone = normalizePhone(pick(t, "contact:phone", "phone", "contact:mobile"));
    const website = toSiteUrl(pick(t, "contact:website", "website", "url"));
    const city = pick(t, "addr:city") || ctx.city;
    const street = [pick(t, "addr:street"), pick(t, "addr:housenumber")].filter(Boolean).join(", ");
    const key = dedupKey({ name, city, phone, website: normalizeWebsite(website) });
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      name,
      category: ctx.category,
      country: ctx.country,
      region: ctx.region,
      city,
      address: street,
      phone,
      email: pick(t, "contact:email", "email"),
      website,
      instagram: instagramOf(t),
      telegram: pick(t, "contact:telegram"),
      whatsapp: normalizePhone(pick(t, "contact:whatsapp")),
      source: "OSM",
      sourceId: `${el.type}/${el.id}`,
      dedupKey: key,
    });
  }
  return out;
}

export type Area = { areaId: number; displayName: string };

/** Город → область OpenStreetMap (Nominatim). Использовать не чаще 1 раза в секунду — так требуют правила сервиса. */
export async function findArea(city: string, country: string, signal?: AbortSignal): Promise<Area> {
  const q = [city, country].filter(Boolean).join(", ");
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=ru&q=${encodeURIComponent(q)}`;
  const r = await fetch(url, { signal });
  if (!r.ok) throw new Error(`Геокодер ответил ${r.status}`);
  const list = (await r.json()) as { osm_type: string; osm_id: number; display_name: string }[];
  const rel = list.find((x) => x.osm_type === "relation");
  if (!rel) throw new Error("Город не найден как административная граница. Уточните название или страну.");
  return { areaId: 3_600_000_000 + rel.osm_id, displayName: rel.display_name };
}

export async function searchOsm(
  area: Area,
  category: Exclude<Category, "OTHER">,
  ctx: { city: string; region: string; country: string; limit: number },
  signal?: AbortSignal,
): Promise<Candidate[]> {
  const body = new URLSearchParams({ data: buildOverpassQuery(area.areaId, category, ctx.limit) }).toString();
  let lastError = "";
  for (const endpoint of OVERPASS_ENDPOINTS) {
    if (signal?.aborted) throw new DOMException("Остановлено", "AbortError");
    try {
      // на каждый сервер не больше 40 с, иначе переходим к следующему зеркалу
      const timeout = AbortSignal.timeout(40_000);
      const both = signal && "any" in AbortSignal ? AbortSignal.any([signal, timeout]) : timeout;
      const r = await fetch(endpoint, { method: "POST", body, signal: both, headers: { "content-type": "application/x-www-form-urlencoded" } });
      if (!r.ok) { lastError = r.status === 429 ? "слишком много запросов, повторите через минуту" : `ответ ${r.status}`; continue; }
      const j = (await r.json()) as { elements?: OsmEl[] };
      return mapOsmElements(j.elements ?? [], { category, ...ctx });
    } catch (e) {
      if (signal?.aborted) throw new DOMException("Остановлено", "AbortError");
      lastError = "сервер недоступен";
    }
  }
  throw new Error(`OpenStreetMap: серверы перегружены или недоступны (${lastError}). Повторите через минуту.`);
}

// Публичные серверы Overpass: при недоступности одного пробуем следующий.
export const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];
