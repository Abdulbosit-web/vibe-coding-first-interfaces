import type { VercelRequest, VercelResponse } from "@vercel/node";
import { guard, body } from "./_lib/guard.js";
import { analyzeWebsite } from "./_lib/fetchSite.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!guard(req, res, 60)) return;
  const { url = "", instagram = "" } = body<{ url?: string; instagram?: string }>(req);
  if (typeof url !== "string" || url.length > 500) return res.status(400).json({ error: "Неверный адрес" });
  const analysis = await analyzeWebsite(url.trim(), String(instagram));
  res.status(200).json({ analysis });
}
