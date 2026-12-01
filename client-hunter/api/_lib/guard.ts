import { timingSafeEqual } from "node:crypto";
import type { VercelRequest, VercelResponse } from "@vercel/node";

const hits = new Map<string, number[]>();

/**
 * Пароль приложения (заголовок x-app-key) и ограничение частоты запросов.
 * shortcut: лимит хранится в памяти одного экземпляра функции; при большой нагрузке — перейти на Redis/KV.
 */
export function guard(req: VercelRequest, res: VercelResponse, perMinute = 30): boolean {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Только POST" });
    return false;
  }
  const expected = process.env.APP_KEY ?? "";
  if (!expected) {
    res.status(503).json({ error: "На сервере не задан APP_KEY. Добавьте его в настройках Vercel." });
    return false;
  }
  const got = String(req.headers["x-app-key"] ?? "");
  const a = Buffer.from(got), b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    res.status(401).json({ error: "Неверный ключ доступа. Проверьте его в настройках приложения." });
    return false;
  }
  const ip = String(req.headers["x-forwarded-for"] ?? "local").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= perMinute) {
    res.status(429).json({ error: "Слишком много запросов, подождите минуту" });
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

export function body<T>(req: VercelRequest): T {
  return (typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body ?? {}) as T;
}
