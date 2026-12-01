import type { SiteAnalysis } from "./analyze";
import type { Category } from "./normalize";

export type Lang = "ru" | "en" | "de" | "uz";
export const LANGS: Lang[] = ["ru", "en", "de", "uz"];

/** Какую услугу предложить категории. Совпадает с примерами из ТЗ. */
export function suggestedService(category: string): string {
  switch (category as Category) {
    case "RESTAURANT":
      return "Современный сайт-меню: категории блюд, фото, цены и QR-код для столиков";
    case "BEAUTY":
      return "Сайт-визитка: услуги с ценами, мастера и онлайн-запись";
    case "SHOP":
      return "Сайт-каталог: категории товаров и поиск";
    default:
      return "Сайт-визитка или лендинг: услуги, контакты и форма заявки";
  }
}

/** Наблюдение, которое уникально для компании: берётся из реального анализа сайта. */
export function observation(a: SiteAnalysis | null, instagram: string, lang: Lang): string {
  const ru: Record<string, string> = {
    NO_WEBSITE: instagram ? "сайта пока нет, всё ведётся через Instagram" : "сайта пока нет",
    SITE_UNAVAILABLE: "сайт сейчас не открывается",
    NO_HTTPS: "сайт открывается без защищённого соединения",
    NO_MOBILE_VIEWPORT: "сайт неудобно открывать с телефона",
    OLD_MARKUP: "сайт выглядит устаревшим",
    NO_MENU_OR_PRICES: "цены или меню на сайте не видно сразу",
    NO_CATALOG: "каталога товаров на сайте не видно",
    NO_ONLINE_BOOKING: "онлайн-записи через сайт нет",
    NO_CONTACTS: "контакты на сайте трудно найти",
    NO_DESCRIPTION: "сайт не описан для поиска",
  };
  const en: Record<string, string> = {
    NO_WEBSITE: instagram ? "there is no website yet, everything runs through Instagram" : "there is no website yet",
    SITE_UNAVAILABLE: "the website is currently not loading",
    NO_HTTPS: "the website is served without a secure connection",
    NO_MOBILE_VIEWPORT: "the website is hard to use on a phone",
    OLD_MARKUP: "the website looks outdated",
    NO_MENU_OR_PRICES: "prices or the menu are not visible right away",
    NO_CATALOG: "there is no visible product catalog",
    NO_ONLINE_BOOKING: "there is no online booking on the website",
    NO_CONTACTS: "contacts are hard to find on the website",
    NO_DESCRIPTION: "the website has no description for search",
  };
  const de: Record<string, string> = {
    NO_WEBSITE: "es gibt noch keine Website",
    SITE_UNAVAILABLE: "die Website ist gerade nicht erreichbar",
    NO_HTTPS: "die Website läuft ohne sichere Verbindung",
    NO_MOBILE_VIEWPORT: "die Website ist auf dem Handy schwer zu bedienen",
    OLD_MARKUP: "die Website wirkt veraltet",
    NO_MENU_OR_PRICES: "Preise oder Speisekarte sind nicht sofort sichtbar",
    NO_CATALOG: "es ist kein Produktkatalog sichtbar",
    NO_ONLINE_BOOKING: "es gibt keine Online-Buchung auf der Website",
    NO_CONTACTS: "Kontakte sind auf der Website schwer zu finden",
    NO_DESCRIPTION: "die Website hat keine Beschreibung für die Suche",
  };
  const uz: Record<string, string> = {
    NO_WEBSITE: "hozircha sayt yo'q",
    SITE_UNAVAILABLE: "sayt hozir ochilmayapti",
    NO_HTTPS: "sayt himoyalangan ulanishsiz ochiladi",
    NO_MOBILE_VIEWPORT: "saytni telefonda ochish qiyin",
    OLD_MARKUP: "sayt eskirgandek ko'rinadi",
    NO_MENU_OR_PRICES: "narxlar yoki menyu darhol ko'rinmaydi",
    NO_CATALOG: "mahsulotlar katalogi ko'rinmaydi",
    NO_ONLINE_BOOKING: "saytda onlayn yozilish yo'q",
    NO_CONTACTS: "saytda kontaktlarni topish qiyin",
    NO_DESCRIPTION: "saytda qidiruv uchun tavsif yo'q",
  };
  const dict = { ru, en, de, uz }[lang];
  const top = a?.issues.find((x) => x in dict);
  if (!top) return lang === "en" ? "I looked at your business online" : lang === "de" ? "ich habe mir Ihr Unternehmen online angesehen" : lang === "uz" ? "biznesingizni onlaynda ko'rib chiqdim" : "посмотрел вашу карточку в сети";
  return dict[top];
}

export type MessageInput = {
  name: string;
  category: string;
  observation: string;
  lang: Lang;
  sender: string; // подпись, из настроек; пусто — без подписи
};

/**
 * Короткое персональное сообщение. Не массовая рассылка: в тексте всегда название компании и наблюдение.
 * Никаких выдуманных результатов и цифр.
 */
export function buildMessage(p: MessageInput): string {
  const sig = p.sender ? `\n${p.sender}` : "";
  if (p.lang === "en") {
    return `Hello! I'm building websites for local businesses. I looked at ${p.name}: ${p.observation}. I can make a free sample page for you to review, without obligation. Would you be interested?${sig}`;
  }
  if (p.lang === "de") {
    return `Guten Tag! Ich erstelle Websites für lokale Betriebe. Ich habe mir ${p.name} angesehen: ${p.observation}. Ich kann Ihnen eine kostenlose Beispielseite zeigen, unverbindlich. Hätten Sie Interesse?${sig}`;
  }
  if (p.lang === "uz") {
    return `Assalomu alaykum! Men mahalliy biznes uchun sayt tayyorlayman. ${p.name}ni ko'rib chiqdim: ${p.observation}. Majburiyatsiz, bepul namunaviy sahifa tayyorlab bera olaman. Qiziqasizmi?${sig}`;
  }
  return `Здравствуйте! Я делаю сайты для местного бизнеса. Посмотрел ${p.name}: ${p.observation}. Могу сделать для вас бесплатный пример страницы, без обязательств. Интересно?${sig}`;
}
