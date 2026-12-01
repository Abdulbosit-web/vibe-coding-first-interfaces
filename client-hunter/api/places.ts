import type { VercelRequest, VercelResponse } from "@vercel/node";
import { guard, body } from "./_lib/guard.js";

const FIELDS = [
  "places.id", "places.displayName", "places.formattedAddress", "places.nationalPhoneNumber",
  "places.internationalPhoneNumber", "places.websiteUri", "places.businessStatus", "places.types",
  "places.rating", "places.userRatingCount", "nextPageToken",
].join(",");

type Place = {
  id: string; displayName?: { text?: string }; formattedAddress?: string; nationalPhoneNumber?: string;
  internationalPhoneNumber?: string; websiteUri?: string; businessStatus?: string; types?: string[];
  rating?: number; userRatingCount?: number;
};

/** Google Places API (New) Text Search. Ключ только на сервере. */
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!guard(req, res, 20)) return;
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return res.status(503).json({ error: "Требуется подключение: задайте GOOGLE_PLACES_API_KEY в Vercel" });
  const { query = "", pageToken = "" } = body<{ query?: string; pageToken?: string }>(req);
  if (!query || query.length > 200) return res.status(400).json({ error: "Пустой запрос" });
  const r = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: { "content-type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELDS },
    body: JSON.stringify({ textQuery: query, languageCode: "ru", pageSize: 20, ...(pageToken ? { pageToken } : {}) }),
  });
  const j = (await r.json().catch(() => ({}))) as { places?: Place[]; nextPageToken?: string; error?: { message?: string } };
  if (!r.ok) return res.status(502).json({ error: `Google: ${j.error?.message ?? r.status}` });
  const places = (j.places ?? [])
    .filter((p) => p.businessStatus !== "CLOSED_PERMANENTLY")
    .map((p) => ({
      placeId: p.id,
      name: p.displayName?.text ?? "",
      address: p.formattedAddress ?? "",
      phone: p.internationalPhoneNumber ?? p.nationalPhoneNumber ?? "",
      website: p.websiteUri ?? "",
      types: p.types ?? [],
      rating: p.rating ?? null,
      ratingCount: p.userRatingCount ?? 0,
    }));
  res.status(200).json({ places, nextPageToken: j.nextPageToken ?? null });
}
