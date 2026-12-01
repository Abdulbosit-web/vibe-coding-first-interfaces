import * as XLSX from "xlsx";
import { dedupKey, normalizeCategory, normalizePhone, normalizeWebsite, toSiteUrl } from "./normalize";

export type ImportRow = {
  name: string;
  category: string;
  country: string;
  region: string;
  city: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  instagram: string;
  telegram: string;
  whatsapp: string;
  sizeHint: string;
  dedupKey: string;
};

export type ImportReport = {
  total: number;
  valid: ImportRow[];
  invalid: { line: number; reason: string }[];
  duplicatesInFile: number;
};

// Заголовки в файле могут быть на русском или английском — сопоставляем по синонимам.
const FIELD_ALIASES: Record<keyof Omit<ImportRow, "dedupKey">, string[]> = {
  name: ["name", "название", "компания", "company", "имя", "наименование"],
  category: ["category", "категория", "тип", "type"],
  country: ["country", "страна"],
  region: ["region", "регион", "область"],
  city: ["city", "город"],
  address: ["address", "адрес"],
  phone: ["phone", "телефон", "tel", "номер"],
  email: ["email", "почта", "e-mail", "mail"],
  website: ["website", "site", "сайт", "url", "веб-сайт"],
  instagram: ["instagram", "инстаграм", "instagram_url", "инст"],
  telegram: ["telegram", "телеграм", "tg"],
  whatsapp: ["whatsapp", "ватсап", "ватсапп"],
  sizeHint: ["size", "размер", "размер бизнеса"],
};

function mapHeaders(headers: string[]): Partial<Record<keyof ImportRow, number>> {
  const out: Partial<Record<keyof ImportRow, number>> = {};
  const norm = headers.map((h) => String(h ?? "").trim().toLowerCase());
  for (const field of Object.keys(FIELD_ALIASES) as (keyof typeof FIELD_ALIASES)[]) {
    const idx = norm.findIndex((h) => FIELD_ALIASES[field].includes(h));
    if (idx >= 0) out[field] = idx;
  }
  return out;
}

/** Разбор CSV или Excel (.xlsx/.xls) из буфера. Файл не сохраняется — только строки. */
export function parseImport(buf: Uint8Array, opts: { defaults: { city: string; region: string; country: string; category: string } }): ImportReport {
  const wb = XLSX.read(buf, { type: "array", raw: false });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return { total: 0, valid: [], invalid: [], duplicatesInFile: 0 };
  const matrix = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1, blankrows: false, defval: "" });
  if (matrix.length === 0) return { total: 0, valid: [], invalid: [], duplicatesInFile: 0 };

  const map = mapHeaders(matrix[0].map(String));
  if (map.name === undefined) {
    return {
      total: matrix.length - 1,
      valid: [],
      invalid: [{ line: 1, reason: "не найдена колонка с названием (name / название)" }],
      duplicatesInFile: 0,
    };
  }

  const cell = (row: unknown[], f: keyof ImportRow) => {
    const i = map[f];
    return i === undefined ? "" : String(row[i] ?? "").trim();
  };

  const valid: ImportRow[] = [];
  const invalid: { line: number; reason: string }[] = [];
  const seen = new Set<string>();
  let duplicatesInFile = 0;

  matrix.slice(1).forEach((row, idx) => {
    const line = idx + 2;
    const name = cell(row, "name");
    if (!name) {
      invalid.push({ line, reason: "пустое название" });
      return;
    }
    const phone = normalizePhone(cell(row, "phone"));
    const website = toSiteUrl(cell(row, "website"));
    const city = cell(row, "city") || opts.defaults.city;
    const rec: Omit<ImportRow, "dedupKey"> = {
      name,
      category: normalizeCategory(cell(row, "category") || opts.defaults.category),
      country: cell(row, "country") || opts.defaults.country,
      region: cell(row, "region") || opts.defaults.region,
      city,
      address: cell(row, "address"),
      phone,
      email: cell(row, "email"),
      website,
      instagram: cell(row, "instagram"),
      telegram: cell(row, "telegram"),
      whatsapp: cell(row, "whatsapp"),
      sizeHint: cell(row, "sizeHint"),
    };
    const key = dedupKey({ name, city, phone, website: normalizeWebsite(website) });
    if (seen.has(key)) {
      duplicatesInFile++;
      return;
    }
    seen.add(key);
    valid.push({ ...rec, dedupKey: key });
  });

  return { total: matrix.length - 1, valid, invalid, duplicatesInFile };
}
