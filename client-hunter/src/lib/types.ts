// Строковые типы, совпадают с enum в prisma/schema.prisma (держим отдельно, чтобы логика тестировалась без генерации Prisma).
export type Intent = "INTERESTED" | "QUESTION" | "LATER" | "DECLINE" | "UNSUBSCRIBE" | "OTHER";
export type LeadStatus = "HOT" | "WARM" | "COLD" | "NO_RESPONSE" | "DECLINED" | "CONVERTED";
export type Stage =
  | "FOUND" | "VERIFIED" | "CONTACT_PREPARED" | "SENT" | "REPLIED" | "NEGOTIATION" | "ORDER" | "DONE";
export const STAGES: Stage[] = [
  "FOUND", "VERIFIED", "CONTACT_PREPARED", "SENT", "REPLIED", "NEGOTIATION", "ORDER", "DONE",
];
export const STAGE_LABEL: Record<Stage, string> = {
  FOUND: "Найден",
  VERIFIED: "Проверен",
  CONTACT_PREPARED: "Контакт подготовлен",
  SENT: "Обращение отправлено",
  REPLIED: "Ответил",
  NEGOTIATION: "Переговоры",
  ORDER: "Заказ",
  DONE: "Завершено",
};
export const STATUS_LABEL: Record<LeadStatus, string> = {
  HOT: "HOT · обсуждает заказ",
  WARM: "WARM · интерес, не готов",
  COLD: "COLD · не проявлял интерес",
  NO_RESPONSE: "NO RESPONSE · не ответил",
  DECLINED: "DECLINED · отказался",
  CONVERTED: "CONVERTED · заказчик",
};
