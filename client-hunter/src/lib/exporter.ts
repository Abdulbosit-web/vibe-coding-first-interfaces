function download(name: string, blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

const cell = (v: unknown) => {
  const s = String(v ?? "");
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function exportCsv(rows: Record<string, unknown>[], name = "client-hunter.csv") {
  const headers = rows.length ? Object.keys(rows[0]) : ["Компания"];
  const text = "﻿" + [headers.map(cell).join(";"), ...rows.map((r) => headers.map((h) => cell(r[h])).join(";"))].join("\n");
  download(name, new Blob([text], { type: "text/csv;charset=utf-8" }));
}

export async function exportXlsx(rows: Record<string, unknown>[], name = "client-hunter.xlsx") {
  const XLSX = await import("xlsx"); // тяжёлая библиотека грузится только при экспорте
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Компании");
  XLSX.writeFile(wb, name);
}

export function exportJson(text: string, name: string) {
  download(name, new Blob([text], { type: "application/json" }));
}
