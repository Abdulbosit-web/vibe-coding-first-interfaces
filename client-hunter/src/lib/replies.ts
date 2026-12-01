import type { Intent } from "./types";

// Порядок важен: отписка и отказ проверяются раньше интереса, чтобы «не пишите» не стало «интересно».
const RULES: [Intent, RegExp][] = [
  ["UNSUBSCRIBE", /не пишите|не беспокойте|удалите|отпис|stop|unsubscribe|nicht mehr|bitte nicht|keine nachricht|yozmang|bezovta/i],
  ["DECLINE", /не нужно|не надо|не интересно|уже есть|не актуально|нет, спасибо|не буду|no thanks|not interested|kein interesse|kerak emas|kerakmas/i],
  ["INTERESTED", /интересно|давайте|да,|да\b|хочу|пришлите|покажите|готов|обсудим|созвон|ja\b|gerne|interessiert|qiziq|ha\b|yes\b|sounds good|let's talk/i],
  ["LATER", /позже|потом|через (неделю|месяц|несколько)|не сейчас|в другой раз|later|nicht jetzt|keine zeit|keyinroq/i],
  ["QUESTION", /\?|сколько|цена|стоимость|что входит|how much|price|was kostet|qancha|narx/i],
];

/** Правила для ответов клиентов на русском, английском, немецком и узбекском. Для спорных случаев — OTHER, ничего не решаем за человека. */
export function classifyReply(text: string): Intent {
  const t = text.trim();
  if (!t) return "OTHER";
  for (const [intent, re] of RULES) if (re.test(t)) return intent;
  return "OTHER";
}
