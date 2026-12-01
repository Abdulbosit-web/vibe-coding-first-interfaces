import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import checkSite from "../api/check-site";
import status from "../api/status";
import ai from "../api/ai";
import places from "../api/places";

type Res = { code: number; json: unknown };
function call(handler: (req: any, res: any) => unknown, opts: { method?: string; key?: string; body?: unknown; ip?: string }) {
  return new Promise<Res>((resolve) => {
    const out: Res = { code: 200, json: null };
    const res = {
      status(c: number) { out.code = c; return res; },
      json(j: unknown) { out.json = j; resolve(out); return res; },
    };
    const req = { method: opts.method ?? "POST", headers: { "x-app-key": opts.key ?? "", "x-forwarded-for": opts.ip ?? "1.1.1.1" }, body: opts.body ?? {} };
    void handler(req, res);
  });
}

let server: http.Server;
let base = "";
before(async () => {
  server = http.createServer((req, res) => {
    if (req.url === "/old") { res.end("<html><body>Меню и цены. Тел +7 914 000 00 00</body></html>"); return; }
    if (req.url === "/redirect") { res.writeHead(302, { location: "/old" }); res.end(); return; }
    res.writeHead(404); res.end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => server.close());

test("без APP_KEY на сервере — 503 с понятным текстом", async () => {
  delete process.env.APP_KEY;
  const r = await call(checkSite, { key: "x", body: { url: "example.com" } });
  assert.equal(r.code, 503);
  assert.match((r.json as { error: string }).error, /APP_KEY/);
});

test("неверный ключ — 401, GET — 405", async () => {
  process.env.APP_KEY = "test-key-123";
  assert.equal((await call(checkSite, { key: "wrong", body: { url: "a.ru" } })).code, 401);
  assert.equal((await call(checkSite, { method: "GET", key: "test-key-123" })).code, 405);
});

test("SSRF: запрос на 127.0.0.1 не уходит, сайт считается недоступным", async () => {
  process.env.APP_KEY = "test-key-123";
  delete process.env.ALLOW_PRIVATE_HOSTS;
  const r = await call(checkSite, { key: "test-key-123", body: { url: `${base}/old` }, ip: "2.2.2.2" });
  assert.equal(r.code, 200);
  assert.deepEqual((r.json as { analysis: { issues: string[] } }).analysis.issues, ["SITE_UNAVAILABLE"]);
});

test("проверка реального сайта и редиректа (локальный сервер, разрешено только в тестах)", async () => {
  process.env.ALLOW_PRIVATE_HOSTS = "1";
  const r = await call(checkSite, { key: "test-key-123", body: { url: `${base}/redirect` }, ip: "3.3.3.3" });
  const a = (r.json as { analysis: { reachable: boolean; hasMenuOrPrices: boolean; issues: string[] } }).analysis;
  assert.equal(a.reachable, true);
  assert.equal(a.hasMenuOrPrices, true);
  assert.ok(a.issues.includes("NO_MOBILE_VIEWPORT"));
  delete process.env.ALLOW_PRIVATE_HOSTS;
});

test("ограничение частоты: после лимита 429", async () => {
  process.env.APP_KEY = "test-key-123";
  let last = 0;
  for (let i = 0; i < 25; i++) last = (await call(places, { key: "test-key-123", body: { query: "кафе" }, ip: "9.9.9.9" })).code;
  assert.equal(last, 429);
});

test("AI и Places без ключей — честное «Требуется подключение»", async () => {
  delete process.env.ANTHROPIC_API_KEY; delete process.env.GOOGLE_PLACES_API_KEY;
  const a = await call(ai, { key: "test-key-123", body: { action: "draft" }, ip: "4.4.4.4" });
  assert.equal(a.code, 503);
  assert.match((a.json as { error: string }).error, /Требуется подключение/);
  const p = await call(places, { key: "test-key-123", body: { query: "кафе" }, ip: "5.5.5.5" });
  assert.equal(p.code, 503);
});

test("status не раскрывает ключи", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-secret";
  const r = await call(status as never, { method: "GET" });
  assert.deepEqual(r.json, { server: true, appKey: true, ai: true, places: false });
  assert.doesNotMatch(JSON.stringify(r.json), /sk-secret/);
  delete process.env.ANTHROPIC_API_KEY;
});
