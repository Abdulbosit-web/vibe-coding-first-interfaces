import type { SiteAnalysis } from "./analyze";
import type { Intent, LeadStatus } from "./types";

export type ScoreInput = {
  analysis: SiteAnalysis | null;
  phone: string;
  email: string;
  telegram: string;
  whatsapp: string;
  instagram: string;
  intents: Intent[]; // входящие ответы, от старых к новым
  sentCount: number; // сколько исходящих отправлено
  daysSinceLastSent: number | null;
  doNotContact: boolean;
  converted: boolean;
};

export type ScoreResult = {
  score: number; // 0–100
  breakdown: { need: number; problems: number; actuality: number; channel: number; interest: number };
  status: LeadStatus;
};

const clamp = (n: number, max: number) => Math.max(0, Math.min(max, Math.round(n)));

/**
 * Рейтинг 0–100 из шести блоков:
 *  потребность 35 · проблемы текущего сайта 15 · актуальность 10 · канал связи 15 · интерес 25.
 * Статус выводится отдельно. «Нет ответа» — не отказ: отказом считается только явный DECLINE/UNSUBSCRIBE.
 */
export function scoreLead(i: ScoreInput): ScoreResult {
  const a = i.analysis;
  let need = 0;
  if (!a || !a.hasWebsite) need = 35;
  else if (!a.reachable) need = 28;
  else need = Math.round(((100 - a.modernity) / 100) * 25) + 5; // чем старше разметка, тем выше потребность

  const problems = a && a.hasWebsite ? clamp(a.issues.filter((x) => x !== "NO_WEBSITE").length * 2.5, 15) : 0;
  const actuality = i.instagram || i.phone ? 10 : 4;
  const channel = clamp(
    (i.phone ? 8 : 0) + (i.whatsapp || i.telegram ? 4 : 0) + (i.email ? 3 : 0),
    15,
  );

  const last = i.intents[i.intents.length - 1];
  const hasInterest = i.intents.includes("INTERESTED");
  const hasQuestion = i.intents.includes("QUESTION");
  let interest = 0;
  if (hasInterest) interest = 25;
  else if (hasQuestion) interest = 18;
  else if (i.intents.includes("LATER")) interest = 10;

  const total = clamp(need + problems + actuality + channel + interest, 100);

  let status: LeadStatus = "COLD";
  if (i.converted) status = "CONVERTED";
  else if (last === "DECLINE" || last === "UNSUBSCRIBE" || i.doNotContact) status = "DECLINED";
  else if (last === "INTERESTED") status = "HOT";
  else if (last === "QUESTION" || last === "LATER") status = "WARM";
  else if (i.sentCount > 0 && i.intents.length === 0) status = "NO_RESPONSE";

  return {
    score: total,
    breakdown: { need, problems, actuality, channel, interest },
    status,
  };
}
