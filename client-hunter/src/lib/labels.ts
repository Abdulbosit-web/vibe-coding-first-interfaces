export const CATEGORY_LABEL: Record<string, string> = {
  RESTAURANT: "Кафе и рестораны",
  BEAUTY: "Салоны красоты",
  SHOP: "Магазины",
  SERVICE: "Услуги и компании",
  OTHER: "Другое",
};
export const SEARCH_WORD: Record<string, string> = {
  RESTAURANT: "кафе ресторан",
  BEAUTY: "салон красоты",
  SHOP: "магазин",
  SERVICE: "компания услуги",
  OTHER: "бизнес",
};
export const ISSUE_TEXT: Record<string, string> = {
  NO_WEBSITE: "Сайта нет", SITE_UNAVAILABLE: "Сайт не открывается", NO_HTTPS: "Нет HTTPS",
  NO_MOBILE_VIEWPORT: "Не адаптирован под телефон", OLD_MARKUP: "Устаревшая разметка",
  NO_DESCRIPTION: "Нет описания для поиска", NO_MENU_OR_PRICES: "Цены или меню не видны",
  NO_CATALOG: "Не видно каталога", NO_ONLINE_BOOKING: "Нет онлайн-записи", NO_CONTACTS: "Контакты трудно найти",
};
export const INTENT_LABEL: Record<string, string> = {
  INTERESTED: "Интерес", QUESTION: "Вопрос", LATER: "Позже", DECLINE: "Отказ", UNSUBSCRIBE: "Просит не писать", OTHER: "Другое",
};
export const fmtDate = (t: number | null, tz?: string) =>
  t ? new Date(t).toLocaleString("ru-RU", { timeZone: tz, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";
