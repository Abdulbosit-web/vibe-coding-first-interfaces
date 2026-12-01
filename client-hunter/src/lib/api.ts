import { getSetting } from "./store";
import type { SiteAnalysis } from "./analyze";
import type { Intent } from "./types";

export type ServerStatus = { server: boolean; appKey: boolean; ai: boolean; places: boolean };

export async function serverStatus(): Promise<ServerStatus> {
  try {
    const r = await fetch("/api/status");
    if (!r.ok) throw new Error();
    return (await r.json()) as ServerStatus;
  } catch {
    return { server: false, appKey: false, ai: false, places: false };
  }
}

async function call<T>(path: string, payload: unknown): Promise<T> {
  const key = await getSetting("appKey");
  if (!key) throw new Error("Укажите ключ доступа в Настройках");
  let r: Response;
  try {
    r = await fetch(path, { method: "POST", headers: { "content-type": "application/json", "x-app-key": key }, body: JSON.stringify(payload) });
  } catch {
    throw new Error("Сервер недоступен. Функция работает только на опубликованном сайте (Vercel).");
  }
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(j.error ?? `Ошибка ${r.status}`);
  return j;
}

export const checkSite = (url: string, instagram: string) =>
  call<{ analysis: SiteAnalysis }>("/api/check-site", { url, instagram }).then((x) => x.analysis);

export type PlaceHit = { placeId: string; name: string; address: string; phone: string; website: string; types: string[]; rating: number | null; ratingCount: number };
export const searchPlaces = (query: string, pageToken?: string) =>
  call<{ places: PlaceHit[]; nextPageToken: string | null }>("/api/places", { query, pageToken });

export const aiDraft = (p: { lang: string; sender: string; business: { name: string; category: string; city: string; service: string; issues: string[]; hasWebsite: boolean; instagram: string } }) =>
  call<{ message: string; why: string }>("/api/ai", { action: "draft", ...p });

export const aiClassify = (p: { lang: string; reply: string; lastMessage: string; price: string }) =>
  call<{ intent: Intent; dealLikelihood: "low" | "medium" | "high"; summary: string; suggestedReply: string }>("/api/ai", { action: "classify", ...p });
