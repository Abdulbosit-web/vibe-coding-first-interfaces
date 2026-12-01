import { test } from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { dedupKey, normalizeCategory, normalizePhone, normalizeWebsite } from "../src/lib/normalize";
import { analyzeHtml, noWebsiteAnalysis } from "../src/lib/analyze";
import { scoreLead, type ScoreInput } from "../src/lib/scoring";
import { classifyReply } from "../src/lib/replies";
import { planFollowUp } from "../src/lib/followup";
import { buildMessage, observation, suggestedService } from "../src/lib/messages";
import { parseImport } from "../src/lib/importer";

test("нормализация телефона, сайта, категории", () => {
  assert.equal(normalizePhone("8 (914) 109-00-00"), "79141090000");
  assert.equal(normalizePhone("+7 914 109 00 00"), "79141090000");
  assert.equal(normalizeWebsite("https://www.Example.ru/menu"), "example.ru");
  assert.equal(normalizeWebsite("example.ru"), "example.ru");
  assert.equal(normalizeWebsite("   "), "");
  assert.equal(normalizeCategory("Кафе"), "RESTAURANT");
  assert.equal(normalizeCategory("что-то"), "OTHER");
});

test("дедупликация: одинаковая компания с разным регистром и форматом телефона — один ключ", () => {
  const a = dedupKey({ name: "«Beauty Mary»", city: "Якутск", phone: "8 914 109 00 00", website: "" });
  const b = dedupKey({ name: "beauty mary", city: "якутск", phone: "+79141090000", website: "https://x.ru" });
  assert.equal(a, b);
  const c = dedupKey({ name: "Beauty Mary", city: "Москва", phone: "+79141090000", website: "" });
  assert.notEqual(a, c);
});

test("анализ HTML: мобильная версия, меню, устаревшая разметка", () => {
  const modern = `<!DOCTYPE html><html><head><title>Салон</title><meta name="viewport" content="width=device-width"><meta name="description" content="Салон красоты">
  </head><body><a href="tel:+79141090000">звонок</a><nav>Меню и цены</nav><a href="https://www.instagram.com/x">ig</a><button>Записаться</button></body></html>`;
  const a = analyzeHtml(modern, { https: true, httpStatus: 200, reachable: true });
  assert.equal(a.hasMobileViewport, true);
  assert.equal(a.hasMenuOrPrices, true);
  assert.equal(a.hasOnlineBooking, true);
  assert.equal(a.instagramLinked, true);
  assert.deepEqual(a.issues.includes("NO_MOBILE_VIEWPORT"), false);

  const old = `<html><body><table><tr><td>Добро пожаловать</td></tr></table></body></html>`;
  const b = analyzeHtml(old, { https: false, httpStatus: 200, reachable: true });
  assert.ok(b.issues.includes("NO_HTTPS"));
  assert.ok(b.issues.includes("NO_MOBILE_VIEWPORT"));
  assert.ok(b.issues.includes("OLD_MARKUP"));
  assert.ok(b.modernity < a.modernity);
});

test("нет сайта — отдельный анализ и высокая потребность", () => {
  const na = noWebsiteAnalysis("https://instagram.com/x");
  assert.deepEqual(na.issues, ["NO_WEBSITE"]);
  const s: ScoreInput = {
    analysis: na, phone: "79141090000", email: "", telegram: "", whatsapp: "", instagram: "x",
    intents: [], sentCount: 0, daysSinceLastSent: null, doNotContact: false, converted: false,
  };
  const r = scoreLead(s);
  assert.equal(r.breakdown.need, 35);
  assert.equal(r.status, "COLD");
  assert.ok(r.score >= 0 && r.score <= 100);
});

test("статусы: отказ и отсутствие ответа различаются", () => {
  const base: ScoreInput = {
    analysis: null, phone: "", email: "", telegram: "", whatsapp: "", instagram: "",
    intents: [], sentCount: 1, daysSinceLastSent: 2, doNotContact: false, converted: false,
  };
  assert.equal(scoreLead(base).status, "NO_RESPONSE");
  assert.equal(scoreLead({ ...base, intents: ["DECLINE"] }).status, "DECLINED");
  assert.equal(scoreLead({ ...base, intents: ["INTERESTED"] }).status, "HOT");
  assert.equal(scoreLead({ ...base, intents: ["QUESTION"] }).status, "WARM");
  assert.equal(scoreLead({ ...base, converted: true, intents: ["DECLINE"] }).status, "CONVERTED");
  assert.equal(scoreLead({ ...base, doNotContact: true }).status, "DECLINED");
});

test("классификация ответов на четырёх языках; отказ важнее интереса", () => {
  assert.equal(classifyReply("Сколько стоит сайт?"), "QUESTION");
  assert.equal(classifyReply("Да, интересно, пришлите пример"), "INTERESTED");
  assert.equal(classifyReply("Не пишите больше"), "UNSUBSCRIBE");
  assert.equal(classifyReply("Спасибо, не нужно"), "DECLINE");
  assert.equal(classifyReply("Напишите позже"), "LATER");
  assert.equal(classifyReply("How much is it?"), "QUESTION");
  assert.equal(classifyReply("Ja, gerne"), "INTERESTED");
  assert.equal(classifyReply("Bugun yozing"), "OTHER");
  assert.equal(classifyReply(""), "OTHER");
});

test("follow-up: 3 и 7 дней, остановка при ответе и отказе", () => {
  const t0 = new Date("2026-01-01T10:00:00Z");
  const day = 86_400_000;
  const now = new Date(t0.getTime() + 1 * day);
  const p1 = planFollowUp([{ createdAt: t0 }], [], { consent: true, doNotContact: false, now });
  assert.equal(p1.nextAt?.getTime(), t0.getTime() + 3 * day);
  const p2 = planFollowUp([{ createdAt: t0 }, { createdAt: new Date(t0.getTime() + 3 * day) }], [], { consent: true, doNotContact: false, now });
  assert.equal(p2.nextAt?.getTime(), t0.getTime() + 7 * day);
  const p3 = planFollowUp([{ createdAt: t0 }, { createdAt: t0 }, { createdAt: t0 }], [], { consent: true, doNotContact: false, now });
  assert.equal(p3.nextAt, null);
  const replied = planFollowUp([{ createdAt: t0 }], [{ createdAt: now, intent: "QUESTION" }], { consent: true, doNotContact: false, now });
  assert.equal(replied.nextAt, null);
  const declined = planFollowUp([{ createdAt: t0 }], [{ createdAt: now, intent: "DECLINE" }], { consent: true, doNotContact: false, now });
  assert.equal(declined.nextAt, null);
  assert.match(declined.action, /Больше не писать/);
  const noConsent = planFollowUp([{ createdAt: t0 }], [], { consent: false, doNotContact: false, now });
  assert.equal(noConsent.nextAt, null);
});

test("сообщение персональное: содержит название и наблюдение, без выдуманных цифр", () => {
  const a = analyzeHtml(`<html><body></body></html>`, { https: true, httpStatus: 200, reachable: true });
  const obs = observation(a, "", "ru");
  const msg = buildMessage({ name: "Beauty Mary", category: "BEAUTY", observation: obs, lang: "ru", sender: "" });
  assert.ok(msg.includes("Beauty Mary"));
  assert.ok(msg.includes(obs));
  assert.doesNotMatch(msg, /\d+ ?%|\d+ клиентов/);
  assert.match(suggestedService("RESTAURANT"), /сайт-меню/i);
  assert.ok(buildMessage({ name: "X", category: "SHOP", observation: "o", lang: "en", sender: "" }).startsWith("Hello"));
  assert.ok(buildMessage({ name: "X", category: "SHOP", observation: "o", lang: "de", sender: "" }).startsWith("Guten"));
  assert.ok(buildMessage({ name: "X", category: "SHOP", observation: "o", lang: "uz", sender: "" }).startsWith("Assalomu"));
});

test("импорт CSV/XLSX: русские заголовки, дубликаты в файле, пустые строки", () => {
  const rows = [
    ["Название", "Категория", "Город", "Телефон", "Сайт", "Инстаграм"],
    ["Кафе Ромашка", "кафе", "Якутск", "8 914 000 00 00", "", "romashka"],
    ["кафе ромашка", "кафе", "Якутск", "+79140000000", "", ""],
    ["", "салон", "Якутск", "", "", ""],
    ["Салон Мари", "салон", "Якутск", "", "maritrend.ru", ""],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Лист1");
  const buf = Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
  const rep = parseImport(buf, { defaults: { city: "", region: "", country: "Россия", category: "OTHER" } });
  assert.equal(rep.valid.length, 2);
  assert.equal(rep.duplicatesInFile, 1);
  assert.equal(rep.invalid.length, 1);
  assert.equal(rep.valid[0].category, "RESTAURANT");
  assert.equal(rep.valid[0].instagram, "romashka");
  assert.equal(rep.valid[1].website, "https://maritrend.ru");
});

test("импорт без колонки названия — понятная ошибка", () => {
  const ws = XLSX.utils.aoa_to_sheet([["Город", "Телефон"], ["Якутск", "123"]]);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "L");
  const rep = parseImport(Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" })), { defaults: { city: "", region: "", country: "", category: "OTHER" } });
  assert.equal(rep.valid.length, 0);
  assert.match(rep.invalid[0].reason, /название/);
});
