import "fake-indexeddb/auto";
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOverpassQuery, mapOsmElements } from "../src/lib/osm";
import { replyProspects, segments, type ProspectInput } from "../src/lib/prospects";
import { isPrivateIp } from "../api/_lib/netguard";
import { whatsappLink, telegramLink, emailLink, instagramLink } from "../src/lib/send";
import { aggregate } from "../src/lib/buckets";
import { db } from "../src/lib/db";
import { saveCandidates, addMessage, updateCompany, loadAll, analytics, dashboard, backup, restore, markConverted, stopAllCampaigns, createCampaign } from "../src/lib/store";

test("OSM: запрос Overpass с областью, фильтрами и лимитом", () => {
  const q = buildOverpassQuery(3605325621, "BEAUTY", 50);
  assert.match(q, /area\(id:3605325621\)/);
  assert.match(q, /"shop"~"\^\(beauty\|hairdresser/);
  assert.match(q, /\["name"\]\(area\.a\)/);
  assert.match(q, /out center tags 50;$/);
  assert.match(buildOverpassQuery(1, "SHOP", 99999), /out center tags 1000;$/);
});

test("OSM: разбор тегов, контакты, дубликаты, закрытые места", () => {
  const els: { type: string; id: number; tags: Record<string, string> }[] = [
    { type: "node", id: 1, tags: { name: "Салон Мари", "contact:phone": "+7 914 111-22-33", website: "mari.ru", "contact:instagram": "https://instagram.com/mari_salon/", "addr:street": "Ленина", "addr:housenumber": "5" } },
    { type: "way", id: 2, tags: { name: "салон мари", phone: "89141112233" } },
    { type: "node", id: 3, tags: { shop: "beauty" } },
    { type: "node", id: 4, tags: { name: "Старый салон", "disused:shop": "beauty" } },
    { type: "node", id: 5, tags: { name: "Без сайта", "addr:city": "Нерюнгри" } },
    { type: "node", id: 6, tags: { name: "Yves Rocher", brand: "Yves Rocher", "brand:wikidata": "Q28496595" } },
  ];
  const out = mapOsmElements(els, { category: "BEAUTY", city: "Якутск", region: "Якутия", country: "Россия" });
  assert.equal(out.length, 2);
  assert.equal(out[0].phone, "79141112233");
  assert.equal(out[0].website, "https://mari.ru");
  assert.equal(out[0].instagram, "mari_salon");
  assert.equal(out[0].address, "Ленина, 5");
  assert.equal(out[0].sourceId, "node/1");
  assert.equal(out[1].city, "Нерюнгри");
  assert.equal(out[1].website, "");
});

test("SSRF: внутренние адреса запрещены, публичные разрешены", () => {
  for (const ip of ["127.0.0.1", "10.0.0.5", "192.168.1.1", "172.16.0.1", "169.254.169.254", "0.0.0.0", "::1", "fd00::1", "::ffff:127.0.0.1", "100.64.0.1"]) assert.equal(isPrivateIp(ip), true, ip);
  for (const ip of ["8.8.8.8", "95.163.0.1", "2a00:1450:4001::1"]) assert.equal(isPrivateIp(ip), false, ip);
});

test("Ссылки отправки: WhatsApp с текстом, Telegram, почта, Instagram", () => {
  assert.equal(whatsappLink("+7 (914) 111-22-33", "Привет"), "https://wa.me/79141112233?text=%D0%9F%D1%80%D0%B8%D0%B2%D0%B5%D1%82");
  assert.equal(whatsappLink("123", "x"), null);
  assert.equal(telegramLink("@mari_salon"), "https://t.me/mari_salon");
  assert.equal(telegramLink("https://t.me/mari_salon"), "https://t.me/mari_salon");
  assert.equal(telegramLink("a b"), null);
  assert.match(emailLink("a@b.ru", "Тема", "Текст")!, /^mailto:a@b\.ru\?subject=/);
  assert.equal(emailLink("нет", "s", "t"), null);
  assert.equal(instagramLink("https://instagram.com/mari_salon/"), "https://instagram.com/mari_salon");
});

test("REPLY PROSPECTS: только при выборке от 5 и только нетронутые из отвечающих сегментов", () => {
  const mk = (i: number, p: Partial<ProspectInput>): ProspectInput => ({ id: String(i), category: "BEAUTY", city: "Якутск", contacted: false, replied: false, interested: false, excluded: false, doNotContact: false, score: i, ...p });
  const small = [mk(1, { contacted: true, replied: true }), mk(2, {})];
  assert.deepEqual(replyProspects(small).ids, []);
  const list = [
    ...[1, 2, 3, 4, 5].map((i) => mk(i, { contacted: true, replied: i <= 3 })),
    ...[6, 7, 8, 9, 10].map((i) => mk(i, { category: "SHOP", contacted: true, replied: false })),
    mk(20, {}), mk(30, {}), mk(40, { excluded: true }), mk(50, { category: "SHOP" }), mk(60, { doNotContact: true }),
  ];
  const r = replyProspects(list);
  assert.deepEqual(r.ids, ["30", "20"]);
  assert.equal(r.basis[0].category, "BEAUTY");
  assert.equal(segments(list).find((s) => s.category === "BEAUTY")!.rate, 60);
});

test("График: пустые дни заполнены нулями", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  const rows = aggregate([{ direction: "OUT", createdAt: now }, { direction: "IN", createdAt: now }], "day", now);
  assert.equal(rows.length, 30);
  assert.deepEqual(rows.at(-1), { bucket: "2026-12-01", sent: 1, replies: 1 });
  assert.equal(rows[0].sent, 0);
});

const cand = (name: string, phone: string, website = "") => ({
  name, category: "BEAUTY" as const, country: "Россия", region: "", city: "Якутск", address: "", phone, email: "", website,
  instagram: "", telegram: "", whatsapp: "", source: "OSM" as const, sourceId: name, dedupKey: `${name.toLowerCase()}|якутск|${phone || "-"}`,
});

test("Хранилище: сохранение без дублей, статусы по ответам, стоп по просьбе не писать", async () => {
  await db.delete(); await db.open();
  const r1 = await saveCandidates([cand("A", "79140000001"), cand("B", "79140000002"), cand("A", "79140000001")]);
  assert.deepEqual(r1, { created: 2, duplicates: 1 });
  const r2 = await saveCandidates([cand("A", "79140000001"), cand("C", "")]);
  assert.deepEqual(r2, { created: 1, duplicates: 1 });

  const [a, b, c] = await db.companies.orderBy("createdAt").toArray();
  assert.equal(a.status, "COLD");
  assert.equal(a.suggestedService.includes("визитка"), true);

  await addMessage(a.id, { direction: "OUT", body: "Здравствуйте", channel: "WHATSAPP", language: "ru" });
  assert.equal((await db.companies.get(a.id))!.status, "NO_RESPONSE");
  assert.equal((await db.companies.get(a.id))!.stage, "SENT");
  await addMessage(a.id, { direction: "IN", body: "Да, интересно", channel: "WHATSAPP", language: "ru" });
  assert.equal((await db.companies.get(a.id))!.status, "HOT");

  await addMessage(b.id, { direction: "OUT", body: "Здравствуйте", channel: "WHATSAPP", language: "ru" });
  await addMessage(b.id, { direction: "IN", body: "Не пишите больше", channel: "WHATSAPP", language: "ru" });
  const bb = (await db.companies.get(b.id))!;
  assert.equal(bb.status, "DECLINED");
  assert.equal(bb.doNotContact, true);
  assert.equal(bb.nextActionAt, null);

  await updateCompany(c.id, { consentToContact: true });
  await addMessage(c.id, { direction: "OUT", body: "Здравствуйте", channel: "EMAIL", language: "ru" });
  const cc = (await db.companies.get(c.id))!;
  assert.ok(cc.nextActionAt && cc.nextActionAt - Date.now() > 2.9 * 86_400_000);

  await markConverted(a.id);
  const all = await loadAll();
  const d = dashboard(all);
  assert.equal(d.total, 3);
  assert.equal(d.sent, 3);
  assert.equal(d.replies, 2);
  assert.equal(d.orders, 1);
  assert.equal(d.replyRate, 67);
  const an = analytics(all, "Asia/Yakutsk");
  assert.match(an.insights[0], /хотя бы 5/);
});

test("Кампании: остановить все", async () => {
  const c = await createCampaign({ name: "Тест", country: "Россия", region: "", city: "Якутск", categories: ["BEAUTY"], limit: 50, siteFilter: "none", requirePhone: false });
  await db.campaigns.update(c.id, { status: "RUNNING" });
  assert.equal(await stopAllCampaigns(), 1);
  assert.equal((await db.campaigns.get(c.id))!.status, "STOPPED");
});

test("Резервная копия: без ключа доступа, восстановление в чистую базу", async () => {
  await db.settings.put({ key: "appKey", value: "secret" });
  const json = await backup();
  assert.doesNotMatch(json, /secret/);
  await db.delete(); await db.open();
  assert.equal(await restore(json), 3);
  assert.equal((await db.messages.count()), 5);
  await assert.rejects(restore('{"app":"other"}'), /не резервная копия/);
});
