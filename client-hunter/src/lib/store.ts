import { db, uid, type Company, type Message, type Campaign } from "./db";
import { scoreLead } from "./scoring";
import { planFollowUp } from "./followup";
import { classifyReply } from "./replies";
import { suggestedService } from "./messages";
import type { Candidate } from "./osm";
import type { Intent, LeadStatus, Stage } from "./types";
import type { SiteAnalysis } from "./analyze";
import { replyProspects, segments, MIN_CONTACTED, type ProspectInput } from "./prospects";

const DAY = 86_400_000;

export async function log(action: string, entity: string, entityId: string, meta?: unknown) {
  await db.logs.add({ action, entity, entityId, meta: meta ?? null, createdAt: Date.now() });
}

export async function getSetting(key: string, fallback = ""): Promise<string> {
  return (await db.settings.get(key))?.value ?? fallback;
}
export async function setSetting(key: string, value: string) {
  await db.settings.put({ key, value });
}

/** Пересчёт рейтинга, статуса и follow-up по всей истории компании. */
export async function recompute(id: string): Promise<void> {
  const c = await db.companies.get(id);
  if (!c) return;
  const msgs = (await db.messages.where("companyId").equals(id).toArray()).sort((a, b) => a.createdAt - b.createdAt);
  const outs = msgs.filter((m) => m.direction === "OUT");
  const ins = msgs.filter((m) => m.direction === "IN");
  const lastSent = outs.at(-1)?.createdAt ?? null;
  const now = Date.now();
  const s = scoreLead({
    analysis: c.analysis,
    phone: c.phone, email: c.email, telegram: c.telegram, whatsapp: c.whatsapp, instagram: c.instagram,
    intents: ins.map((m) => m.intent).filter((x): x is Intent => Boolean(x)),
    sentCount: outs.length,
    daysSinceLastSent: lastSent ? (now - lastSent) / DAY : null,
    doNotContact: c.doNotContact,
    converted: c.status === "CONVERTED",
  });
  const plan = planFollowUp(
    outs.map((m) => ({ createdAt: new Date(m.createdAt) })),
    ins.map((m) => ({ createdAt: new Date(m.createdAt), intent: m.intent })),
    { consent: c.consentToContact, doNotContact: c.doNotContact, now: new Date(now) },
  );
  await db.companies.update(id, {
    score: s.score,
    status: s.status as LeadStatus,
    followUpStep: outs.length,
    nextActionAt: plan.nextAt ? plan.nextAt.getTime() : null,
    nextAction: plan.action,
    lastContactAt: lastSent,
    updatedAt: now,
  });
}

function fromCandidate(c: Candidate, campaignId: string): Company {
  const now = Date.now();
  return {
    id: uid(), dedupKey: c.dedupKey, name: c.name, category: c.category, country: c.country, region: c.region,
    city: c.city, address: c.address, phone: c.phone, email: c.email, website: c.website, instagram: c.instagram,
    telegram: c.telegram, whatsapp: c.whatsapp, source: c.source, sourceId: c.sourceId, campaignId,
    stage: "FOUND", status: "COLD", score: 0, suggestedService: suggestedService(c.category),
    analysis: null, analyzedAt: null, consentToContact: false, doNotContact: false, excluded: false,
    followUpStep: 0, lastContactAt: null, nextActionAt: null, nextAction: "", comments: "", aiLikelihood: "",
    createdAt: now, updatedAt: now,
  };
}

/** Сохранить найденных. Дубликаты по ключу пропускаются — в том числе уже сохранённые раньше. */
export async function saveCandidates(cands: Candidate[], campaignId = "") {
  const keys = cands.map((c) => c.dedupKey);
  const existing = new Set((await db.companies.where("dedupKey").anyOf(keys).toArray()).map((c) => c.dedupKey));
  const fresh: Company[] = [];
  const inBatch = new Set<string>();
  for (const c of cands) {
    if (existing.has(c.dedupKey) || inBatch.has(c.dedupKey)) continue;
    inBatch.add(c.dedupKey);
    fresh.push(fromCandidate(c, campaignId));
  }
  await db.companies.bulkAdd(fresh);
  for (const c of fresh) await recompute(c.id);
  await log("SAVE_COMPANIES", "Campaign", campaignId || "-", { created: fresh.length, duplicates: cands.length - fresh.length });
  return { created: fresh.length, duplicates: cands.length - fresh.length };
}

export async function existingKeys(keys: string[]): Promise<Set<string>> {
  return new Set((await db.companies.where("dedupKey").anyOf(keys).toArray()).map((c) => c.dedupKey));
}

export async function setAnalysis(id: string, analysis: SiteAnalysis) {
  const c = await db.companies.get(id);
  if (!c) return;
  await db.companies.update(id, {
    analysis, analyzedAt: Date.now(),
    stage: c.stage === "FOUND" ? "VERIFIED" : c.stage,
  });
  await log("ANALYZE", "Company", id, { issues: analysis.issues });
  await recompute(id);
}

export async function addMessage(
  companyId: string,
  p: { direction: "OUT" | "IN"; body: string; channel: string; language: string; intent?: Intent | null },
): Promise<Message> {
  const intent = p.direction === "IN" ? p.intent ?? classifyReply(p.body) : null;
  const msg: Message = { id: uid(), companyId, direction: p.direction, body: p.body, channel: p.channel, language: p.language, intent, createdAt: Date.now() };
  await db.messages.add(msg);
  const c = await db.companies.get(companyId);
  if (c) {
    let stage: Stage = c.stage;
    if (p.direction === "OUT" && ["FOUND", "VERIFIED", "CONTACT_PREPARED"].includes(stage)) stage = "SENT";
    if (p.direction === "IN" && ["FOUND", "VERIFIED", "CONTACT_PREPARED", "SENT"].includes(stage)) stage = "REPLIED";
    const patch: Partial<Company> = { stage };
    if (intent === "UNSUBSCRIBE") patch.doNotContact = true; // просьба не писать — сразу стоп
    await db.companies.update(companyId, patch);
  }
  await log(p.direction === "OUT" ? "MESSAGE_SENT" : "REPLY_RECORDED", "Company", companyId, { intent, channel: p.channel });
  await recompute(companyId);
  return msg;
}

export async function updateCompany(id: string, patch: Partial<Company>) {
  await db.companies.update(id, { ...patch, updatedAt: Date.now() });
  await recompute(id);
}

export async function markConverted(id: string) {
  await db.companies.update(id, { status: "CONVERTED", stage: "ORDER", updatedAt: Date.now() });
  await log("CONVERTED", "Company", id);
  await recompute(id);
}

export async function deleteCompany(id: string) {
  await db.transaction("rw", db.companies, db.messages, async () => {
    await db.messages.where("companyId").equals(id).delete();
    await db.companies.delete(id);
  });
  await log("DELETE", "Company", id);
}

// ---------- кампании ----------

export async function createCampaign(p: Omit<Campaign, "id" | "status" | "found" | "saved" | "lastError" | "createdAt">) {
  const c: Campaign = { ...p, id: uid(), status: "DRAFT", found: 0, saved: 0, lastError: "", createdAt: Date.now() };
  await db.campaigns.add(c);
  await log("CAMPAIGN_CREATED", "Campaign", c.id, { name: c.name });
  return c;
}

export async function stopAllCampaigns() {
  const running = await db.campaigns.where("status").anyOf(["RUNNING", "PAUSED"]).toArray();
  for (const c of running) await db.campaigns.update(c.id, { status: "STOPPED" });
  await log("STOP_ALL", "Campaign", "*", { stopped: running.length });
  return running.length;
}

// ---------- аналитика ----------

export type CompanyWithMsgs = Company & { msgs: Message[] };

export async function loadAll(): Promise<CompanyWithMsgs[]> {
  const [companies, messages] = await Promise.all([db.companies.toArray(), db.messages.toArray()]);
  const by = new Map<string, Message[]>();
  for (const m of messages) (by.get(m.companyId) ?? by.set(m.companyId, []).get(m.companyId)!).push(m);
  return companies.map((c) => ({ ...c, msgs: by.get(c.id) ?? [] }));
}

export function toProspectInput(c: CompanyWithMsgs): ProspectInput {
  const ins = c.msgs.filter((m) => m.direction === "IN");
  return {
    id: c.id, category: c.category, city: c.city, score: c.score, excluded: c.excluded, doNotContact: c.doNotContact,
    contacted: c.msgs.some((m) => m.direction === "OUT"),
    replied: ins.length > 0,
    interested: ins.some((m) => m.intent === "INTERESTED" || m.intent === "QUESTION"),
  };
}

export function dashboard(all: CompanyWithMsgs[]) {
  const contacted = all.filter((c) => c.msgs.some((m) => m.direction === "OUT"));
  const replied = contacted.filter((c) => c.msgs.some((m) => m.direction === "IN"));
  const orders = all.filter((c) => c.status === "CONVERTED").length;
  const msgs = all.flatMap((c) => c.msgs);
  return {
    total: all.filter((c) => !c.excluded).length,
    analyzed: all.filter((c) => c.analyzedAt).length,
    noSite: all.filter((c) => !c.website && !c.excluded).length,
    potential: all.filter((c) => c.score >= 50 && !c.excluded && c.status !== "DECLINED" && c.status !== "CONVERTED").length,
    sent: msgs.filter((m) => m.direction === "OUT").length,
    replies: msgs.filter((m) => m.direction === "IN").length,
    interested: all.filter((c) => c.status === "HOT").length,
    negotiating: all.filter((c) => c.stage === "NEGOTIATION").length,
    orders,
    replyRate: contacted.length ? Math.round((replied.length / contacted.length) * 100) : 0,
    conversion: contacted.length ? Math.round((orders / contacted.length) * 1000) / 10 : 0,
    due: all.filter((c) => c.nextActionAt && c.nextActionAt <= Date.now() && !c.doNotContact).length,
    series: msgs.map((m) => ({ direction: m.direction, createdAt: new Date(m.createdAt) })),
  };
}

export function analytics(all: CompanyWithMsgs[], timeZone: string) {
  const input = all.map(toProspectInput);
  const contactedCount = input.filter((x) => x.contacted).length;
  const segs = segments(input);
  const byCat = new Map<string, { key: string; contacted: number; replied: number; interested: number }>();
  const bySvc = new Map<string, { key: string; contacted: number; replied: number; interested: number }>();
  const byHour = new Map<number, number>();
  const delays: number[] = [];
  const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone });
  for (const c of all) {
    const outs = c.msgs.filter((m) => m.direction === "OUT").sort((a, b) => a.createdAt - b.createdAt);
    const ins = c.msgs.filter((m) => m.direction === "IN").sort((a, b) => a.createdAt - b.createdAt);
    if (!outs.length) continue;
    const p = toProspectInput(c);
    for (const [map, key] of [[byCat, c.category], [bySvc, c.suggestedService || "—"]] as const) {
      const r = map.get(key) ?? { key, contacted: 0, replied: 0, interested: 0 };
      r.contacted++;
      if (p.replied) r.replied++;
      if (p.interested) r.interested++;
      map.set(key, r);
    }
    for (const m of ins) byHour.set(Number(fmt.format(m.createdAt)), (byHour.get(Number(fmt.format(m.createdAt))) ?? 0) + 1);
    if (ins.length) delays.push((ins[0].createdAt - outs[0].createdAt) / 3_600_000);
  }
  const rate = (r: { contacted: number; replied: number }) => (r.contacted ? Math.round((r.replied / r.contacted) * 100) : 0);
  const list = (m: typeof byCat) => [...m.values()].map((r) => ({ ...r, rate: rate(r) })).sort((a, b) => b.rate - a.rate || b.contacted - a.contacted);
  const categories = list(byCat);
  const services = list(bySvc);
  const hours = [...byHour.entries()].sort((a, b) => a[0] - b[0]).map(([hour, count]) => ({ hour, count }));
  const medianDelay = delays.length ? delays.sort((a, b) => a - b)[Math.floor(delays.length / 2)] : null;
  const insights: string[] = [];
  if (contactedCount < MIN_CONTACTED) {
    insights.push(`Выводы появятся, когда будет хотя бы ${MIN_CONTACTED} компаний с отправленным обращением. Сейчас: ${contactedCount}.`);
  } else {
    const top = categories.find((x) => x.replied > 0);
    if (top) insights.push(`Чаще всего отвечают: ${top.key} — ${top.replied} из ${top.contacted} (${top.rate}%).`);
    const seg = segs.find((s) => s.replied > 0 && s.contacted >= MIN_CONTACTED);
    if (seg) insights.push(`Лучший город для этой категории: ${seg.city || "не указан"} (${seg.category}, ${seg.rate}% ответов).`);
    const svc = services.find((x) => x.interested > 0);
    if (svc) insights.push(`Больше всего интереса вызывает предложение: «${svc.key}».`);
    const peak = [...hours].sort((a, b) => b.count - a.count)[0];
    if (peak) insights.push(`Ответы чаще приходят около ${String(peak.hour).padStart(2, "0")}:00 (${timeZone}).`);
    if (medianDelay !== null) insights.push(`Обычно отвечают через ${medianDelay < 1 ? "меньше часа" : `${Math.round(medianDelay)} ч`} после первого сообщения.`);
    if (!top) insights.push("Ответов пока нет: попробуйте другие категории или текст сообщения.");
  }
  const prospects = replyProspects(input);
  return { contactedCount, categories, services, hours, segments: segs, insights, prospects, medianDelay };
}

// ---------- экспорт и резервная копия ----------

export function exportRows(all: CompanyWithMsgs[], campaigns: Campaign[]) {
  const camp = new Map(campaigns.map((c) => [c.id, c.name]));
  const d = (t: number | null) => (t ? new Date(t).toISOString().slice(0, 10) : "");
  return [...all].sort((a, b) => b.score - a.score).map((c) => ({
    "Компания": c.name, "Категория": c.category, "Город": c.city, "Адрес": c.address, "Телефон": c.phone,
    "Email": c.email, "Сайт": c.website, "Instagram": c.instagram, "Рейтинг": c.score, "Статус": c.status,
    "Этап": c.stage, "Услуга": c.suggestedService, "Сообщений": c.msgs.filter((m) => m.direction === "OUT").length,
    "Ответов": c.msgs.filter((m) => m.direction === "IN").length, "Следующее действие": c.nextAction,
    "Дата действия": d(c.nextActionAt), "Последний контакт": d(c.lastContactAt), "Кампания": camp.get(c.campaignId) ?? "",
    "Источник": c.source, "Комментарии": c.comments,
  }));
}

export async function backup(): Promise<string> {
  const [companies, messages, campaigns, settings] = await Promise.all([
    db.companies.toArray(), db.messages.toArray(), db.campaigns.toArray(), db.settings.toArray(),
  ]);
  // ключ доступа к серверу в копию не кладём
  return JSON.stringify({ app: "client-hunter", version: 1, exportedAt: new Date().toISOString(), companies, messages, campaigns, settings: settings.filter((s) => s.key !== "appKey") });
}

export async function restore(json: string) {
  const data = JSON.parse(json) as { app?: string; companies?: Company[]; messages?: Message[]; campaigns?: Campaign[]; settings?: { key: string; value: string }[] };
  if (data.app !== "client-hunter" || !Array.isArray(data.companies)) throw new Error("Это не резервная копия CLIENT HUNTER");
  await db.transaction("rw", [db.companies, db.messages, db.campaigns, db.settings], async () => {
    await db.companies.bulkPut(data.companies ?? []);
    await db.messages.bulkPut(data.messages ?? []);
    await db.campaigns.bulkPut(data.campaigns ?? []);
    await db.settings.bulkPut((data.settings ?? []).filter((s) => s.key !== "appKey"));
  });
  await log("RESTORE", "Backup", "-", { companies: data.companies.length });
  return data.companies.length;
}
