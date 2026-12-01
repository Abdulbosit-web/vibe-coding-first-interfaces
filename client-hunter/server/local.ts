/**
 * Локальный запуск на ПК: раздаёт собранный сайт из dist/ и серверные функции из api/ — как на Vercel.
 * Ключи берутся из файла .env рядом (APP_KEY, ANTHROPIC_API_KEY, GOOGLE_PLACES_API_KEY).
 */
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { existsSync, readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import checkSite from "../api/check-site.js";
import status from "../api/status.js";
import places from "../api/places.js";
import ai from "../api/ai.js";

if (existsSync(".env")) {
  for (const line of readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*"?(.*?)"?\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
}

const ROUTES: Record<string, (req: any, res: any) => unknown> = { "/api/check-site": checkSite, "/api/status": status, "/api/places": places, "/api/ai": ai };
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".json": "application/json", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2", ".woff": "font/woff" };
const ROOT = join(process.cwd(), "dist");
const PORT = Number(process.env.PORT ?? 5173);

http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const fn = ROUTES[url.pathname];
  if (fn) {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const c of req) { size += c.length; if (size > 1_000_000) { res.writeHead(413).end(); return; } chunks.push(c as Buffer); }
    let body: unknown = {};
    try { body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {}; } catch { res.writeHead(400).end(); return; }
    const vres = {
      statusCode: 200,
      status(c: number) { this.statusCode = c; return this; },
      json(j: unknown) { res.writeHead(this.statusCode, { "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify(j)); return this; },
    };
    try { await fn({ method: req.method, headers: { ...req.headers, "x-forwarded-for": req.socket.remoteAddress }, body }, vres); }
    catch { if (!res.headersSent) res.writeHead(500).end(); }
    return;
  }
  let path = normalize(join(ROOT, decodeURIComponent(url.pathname)));
  if (!path.startsWith(ROOT)) { res.writeHead(403).end(); return; }
  try { if ((await stat(path)).isDirectory()) path = join(path, "index.html"); } catch { path = join(ROOT, "index.html"); }
  try {
    const data = await readFile(path);
    res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" });
    res.end(data);
  } catch { res.writeHead(404).end(); }
}).listen(PORT, () => console.log(`CLIENT HUNTER AI: http://localhost:${PORT}`));
