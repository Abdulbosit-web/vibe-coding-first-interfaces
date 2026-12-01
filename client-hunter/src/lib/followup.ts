import type { Intent } from "./types";

export const FOLLOW_UP_DAYS = [3, 7] as const; // через 3 дня и через 7 дней после первого сообщения

export type OutMsg = { createdAt: Date };
export type InMsg = { createdAt: Date; intent: Intent | null };

export type FollowUpPlan = {
  step: number; // сколько исходящих уже отправлено
  nextAt: Date | null;
  action: string;
  stopReason: string | null;
};

/**
 * Чистая функция. Возвращает, что делать дальше. Ничего не отправляет.
 * Автоотправка выключена: план только показывает, что и когда стоит написать вручную.
 */
export function planFollowUp(
  out: OutMsg[],
  inbound: InMsg[],
  opts: { consent: boolean; doNotContact: boolean; now: Date },
): FollowUpPlan {
  const sent = [...out].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const step = sent.length;
  if (opts.doNotContact || inbound.some((m) => m.intent === "DECLINE" || m.intent === "UNSUBSCRIBE")) {
    return { step, nextAt: null, action: "Больше не писать", stopReason: "отказ или просьба не писать" };
  }
  if (inbound.length > 0) {
    return { step, nextAt: null, action: "Ответить клиенту вручную", stopReason: "клиент ответил, автоматика остановлена" };
  }
  if (step === 0) {
    return { step, nextAt: null, action: "Подготовить первое обращение", stopReason: null };
  }
  if (!opts.consent) {
    return { step, nextAt: null, action: "Нет подтверждения, что можно писать повторно", stopReason: "нет согласия" };
  }
  const idx = step - 1; // индекс следующего follow-up
  if (idx >= FOLLOW_UP_DAYS.length) {
    return { step, nextAt: null, action: "Последнее напоминание отправлено, цикл закрыт", stopReason: "лимит обращений" };
  }
  const base = sent[0].createdAt.getTime();
  const due = new Date(base + FOLLOW_UP_DAYS[idx] * 86_400_000);
  const overdue = due.getTime() <= opts.now.getTime();
  return {
    step,
    nextAt: due,
    action: `${idx === 0 ? "Повторное обращение" : "Последнее вежливое напоминание"}${overdue ? " — пора" : ""}`,
    stopReason: null,
  };
}
