import { db } from "./db";
import { analyzeWebsite, type SiteAnalysis } from "./analyze";
import { scoreLead } from "./scoring";
import { planFollowUp } from "./followup";
import { classifyReply } from "./replies";
import { buildMessage, observation, suggestedService, type Lang } from "./messages";
import type { ImportRow } from "./importer";
import type { Intent, Stage, LeadStatus } from "./types";

const DAY = 86_400_000;

/** Пересчёт рейтинга, статуса и плана follow-up по всей истории компании. */
export async function recomputeCompany(id: string): Promise<void> {
  const c = await db.company.findUnique({
    where: { id },
    include: { messages: { orderBy: { createdAt: "asc" } } },
  });
  if (!c) return;
  const outs = c.messages.filter((m) => m.direction === "OUT");
  const ins = c.messages.filter((m) => m.direction === "IN");
  const lastSent = outs[outs.length - 1]?.createdAt ?? null;
  const now = new Date();
  const scored = scoreLead({
    analysis: (c.analysis as SiteAnalysis | null) ?? null,
    phone: c.phone,
    email: c.email,
    telegram: c.telegram,
    whatsapp: c.whatsapp,
    instagram: c.instagram,
    intents: ins.map((m) => m.intent).filter((x): x is Intent => Boolean(x)),
    sentCount: outs.length,
    daysSinceLastSent: lastSent ? (now.getTime() - lastSent.getTime()) / DAY : null,
    doNotContact: c.doNotContact,
    converted: c.status === "CONVERTED",
  });
  const plan = planFollowUp(outs, ins.map((m) => ({ createdAt: m.createdAt, intent: m.intent })), {
    consent: c.consentToContact,
    doNotContact: c.doNotContact,
    now,
  });
  await db.company.update({
    where: { id },
    data: {
      score: scored.score,
      status: scored.status as LeadStatus,
      followUpStep: outs.length,
      nextActionAt: plan.nextAt,
      nextAction: plan.action,
      lastContactAt: lastSent,
    },
  });
}

export async function analyzeCompany(id: string): Promise<SiteAnalysis | null> {
  const c = await db.company.findUnique({ where: { id } });
  if (!c) return null;
  const analysis = await analyzeWebsite(c.website, c.instagram);
  await db.company.update({
    where: { id },
    data: {
      analysis: analysis as unknown as object,
      analyzedAt: new Date(),
      suggestedService: suggestedService(c.category),
      stage: c.stage === "FOUND" ? "VERIFIED" : c.stage,
    },
  });
  await log("ANALYZE", "Company", id, { issues: analysis.issues });
  await recomputeCompany(id);
  return analysis;
}

export async function log(action: string, entity: string, entityId: string, meta?: object) {
  await db.activityLog.create({ data: { action, entity, entityId, meta: meta as object | undefined } });
}

/** Создаёт компании из импорта. Дубликаты (по dedupKey) пропускаются. Лимит кампании соблюдается. */
export async function importRows(rows: ImportRow[], campaignId: string | null) {
  let campaign = campaignId ? await db.campaign.findUnique({ where: { id: campaignId } }) : null;
  let room = Number.POSITIVE_INFINITY;
  if (campaign) {
    const existing = await db.company.count({ where: { campaignId: campaign.id } });
    room = Math.max(0, campaign.limit - existing);
  }
  const keys = rows.map((r) => r.dedupKey);
  const already = new Set(
    (await db.company.findMany({ where: { dedupKey: { in: keys } }, select: { dedupKey: true } })).map((x) => x.dedupKey),
  );
  let created = 0;
  let duplicates = 0;
  let skippedByLimit = 0;
  for (const r of rows) {
    if (already.has(r.dedupKey)) {
      duplicates++;
      continue;
    }
    if (created >= room) {
      skippedByLimit++;
      continue;
    }
    const c = await db.company.create({
      data: { ...r, source: "IMPORT", campaignId: campaign?.id ?? null, stage: "FOUND", status: "COLD" },
    });
    already.add(r.dedupKey);
    created++;
    await recomputeCompany(c.id);
  }
  await log("IMPORT", "Company", campaign?.id ?? "-", { created, duplicates, skippedByLimit });
  return { created, duplicates, skippedByLimit };
}

export async function addMessage(
  companyId: string,
  p: { direction: "OUT" | "IN"; body: string; channel?: string; language?: string },
) {
  let intent: Intent | null = null;
  if (p.direction === "IN") intent = classifyReply(p.body);
  const msg = await db.message.create({
    data: { companyId, direction: p.direction, body: p.body, channel: p.channel ?? "MANUAL", language: p.language ?? "ru", intent },
  });
  const company = await db.company.findUnique({ where: { id: companyId } });
  if (company) {
    let stage: Stage = company.stage as Stage;
    if (p.direction === "OUT" && ["FOUND", "VERIFIED", "CONTACT_PREPARED"].includes(stage)) stage = "SENT";
    if (p.direction === "IN" && ["FOUND", "VERIFIED", "CONTACT_PREPARED", "SENT"].includes(stage)) stage = "REPLIED";
    if (stage !== company.stage) await db.company.update({ where: { id: companyId }, data: { stage } });
  }
  await log(p.direction === "OUT" ? "MESSAGE_SENT_MARKED" : "REPLY_RECORDED", "Company", companyId, { intent });
  await recomputeCompany(companyId);
  return msg;
}

export function draftFor(c: { name: string; category: string; website: string; instagram: string; analysis: unknown }, lang: Lang) {
  const a = (c.analysis as SiteAnalysis | null) ?? null;
  return buildMessage({
    name: c.name,
    category: c.category,
    observation: observation(a, c.instagram, lang),
    lang,
    sender: process.env.SENDER_NAME ?? "",
  });
}

export async function stopAllCampaigns() {
  const res = await db.campaign.updateMany({ where: { status: "ACTIVE" }, data: { status: "STOPPED" } });
  await log("STOP_ALL", "Campaign", "*", { stopped: res.count });
  return res.count;
}

export async function setLeadFields(
  id: string,
  p: Partial<{ stage: Stage; comments: string; consentToContact: boolean; doNotContact: boolean; converted: boolean }>,
) {
  const data: Record<string, unknown> = {};
  if (p.stage) data.stage = p.stage;
  if (p.comments !== undefined) data.comments = p.comments;
  if (p.consentToContact !== undefined) data.consentToContact = p.consentToContact;
  if (p.doNotContact !== undefined) data.doNotContact = p.doNotContact;
  if (p.converted) {
    data.status = "CONVERTED";
    data.stage = "ORDER";
  }
  await db.company.update({ where: { id }, data });
  await recomputeCompany(id);
}

/** Аналитика ответов. Выводы строятся только при достаточном объёме данных. */
export async function replyAnalytics(timeZone: string) {
  const companies = await db.company.findMany({
    include: { messages: { select: { direction: true, intent: true, createdAt: true } } },
  });
  type Row = { key: string; contacted: number; replied: number; interested: number };
  const byCat = new Map<string, Row>();
  const bySvc = new Map<string, Row>();
  const byHour = new Map<number, number>();
  const bump = (m: Map<string, Row>, key: string, f: (r: Row) => void) => {
    const r = m.get(key) ?? { key, contacted: 0, replied: 0, interested: 0 };
    f(r);
    m.set(key, r);
  };
  const fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone });
  for (const c of companies) {
    const outs = c.messages.filter((m) => m.direction === "OUT");
    const ins = c.messages.filter((m) => m.direction === "IN");
    if (outs.length === 0) continue;
    const interested = ins.some((m) => m.intent === "INTERESTED" || m.intent === "QUESTION");
    for (const map of [byCat, bySvc]) {
      const key = map === byCat ? c.category : c.suggestedService || "не определена";
      bump(map, key, (r) => {
        r.contacted++;
        if (ins.length) r.replied++;
        if (interested) r.interested++;
      });
    }
    for (const m of ins) {
      const h = Number(fmt.format(m.createdAt));
      byHour.set(h, (byHour.get(h) ?? 0) + 1);
    }
  }
  const sample = companies.filter((c) => c.messages.some((m) => m.direction === "OUT")).length;
  const enough = sample >= 5;
  const toList = (m: Map<string, Row>) =>
    [...m.values()].map((r) => ({ ...r, rate: r.contacted ? Math.round((r.replied / r.contacted) * 100) : 0 }))
      .sort((a, b) => b.rate - a.rate || b.contacted - a.contacted);
  const categories = toList(byCat);
  const services = toList(bySvc);
  const hours = [...byHour.entries()].sort((a, b) => a[0] - b[0]).map(([hour, count]) => ({ hour, count }));
  const insights: string[] = [];
  if (!enough) insights.push(`Выводы появятся, когда будет хотя бы 5 компаний с отправленным обращением (сейчас ${sample}).`);
  else {
    const top = categories.find((x) => x.replied > 0);
    if (top) insights.push(`Чаще всего отвечают: ${top.key}, ${top.replied} из ${top.contacted} (${top.rate}%).`);
    const topSvc = services.find((x) => x.replied > 0);
    if (topSvc) insights.push(`Лучше всего откликается предложение: ${topSvc.key}.`);
    const peak = hours.slice().sort((a, b) => b.count - a.count)[0];
    if (peak) insights.push(`Чаще всего приходят ответы около ${peak.hour}:00 (часовой пояс ${timeZone}).`);
  }
  return { sample, enough, categories, services, hours, insights };
}

export async function dashboardStats(days: number) {
  const since = new Date(Date.now() - days * DAY);
  const [total, analyzed, noSite, potential, outs, ins, negotiating, orders, sentCompanies, repliedCompanies, msgs] =
    await Promise.all([
      db.company.count(),
      db.company.count({ where: { analyzedAt: { not: null } } }),
      db.company.count({ where: { website: "" } }),
      db.company.count({ where: { score: { gte: 50 }, status: { notIn: ["DECLINED", "CONVERTED"] } } }),
      db.message.count({ where: { direction: "OUT" } }),
      db.message.count({ where: { direction: "IN" } }),
      db.company.count({ where: { stage: "NEGOTIATION" } }),
      db.company.count({ where: { status: "CONVERTED" } }),
      db.company.count({ where: { messages: { some: { direction: "OUT" } } } }),
      db.company.count({ where: { messages: { some: { direction: "IN" } } } }),
      db.message.findMany({ where: { createdAt: { gte: since } }, select: { direction: true, createdAt: true } }),
    ]);
  return {
    total, analyzed, noSite, potential, outs, ins, negotiating, orders,
    interested: await db.company.count({ where: { status: "HOT" } }),
    replyRate: sentCompanies ? Math.round((repliedCompanies / sentCompanies) * 100) : 0,
    conversion: sentCompanies ? Math.round((orders / sentCompanies) * 1000) / 10 : 0,
    series: msgs,
  };
}

export async function exportRows() {
  const list = await db.company.findMany({ orderBy: { score: "desc" }, include: { campaign: true } });
  return list.map((c) => ({
    "Компания": c.name,
    "Категория": c.category,
    "Город": c.city,
    "Телефон": c.phone,
    "Сайт": c.website,
    "Instagram": c.instagram,
    "Рейтинг": c.score,
    "Статус": c.status,
    "Этап": c.stage,
    "Предлагаемая услуга": c.suggestedService,
    "Следующее действие": c.nextAction,
    "Дата следующего действия": c.nextActionAt ? c.nextActionAt.toISOString().slice(0, 10) : "",
    "Последний контакт": c.lastContactAt ? c.lastContactAt.toISOString().slice(0, 10) : "",
    "Кампания": c.campaign?.name ?? "",
    "Комментарии": c.comments,
  }));
}
