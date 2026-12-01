import type { VercelRequest, VercelResponse } from "@vercel/node";

// Только наличие ключей (true/false), сами ключи никогда не отдаются.
export default function handler(_req: VercelRequest, res: VercelResponse) {
  res.status(200).json({
    server: true,
    appKey: Boolean(process.env.APP_KEY),
    ai: Boolean(process.env.ANTHROPIC_API_KEY),
    places: Boolean(process.env.GOOGLE_PLACES_API_KEY),
  });
}
