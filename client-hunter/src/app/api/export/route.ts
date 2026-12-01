import * as XLSX from "xlsx";
import { exportRows } from "@/lib/service";

export const runtime = "nodejs";

function csvCell(v: unknown) {
  const s = String(v ?? "");
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: Request) {
  const format = new URL(req.url).searchParams.get("format") === "xlsx" ? "xlsx" : "csv";
  const rows = await exportRows();
  const headers = rows.length ? Object.keys(rows[0]) : ["Компания"];
  if (format === "xlsx") {
    const ws = XLSX.utils.json_to_sheet(rows, { header: headers });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Компании");
    const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
    return new Response(new Uint8Array(buf), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": 'attachment; filename="client-hunter.xlsx"',
      },
    });
  }
  const body = "﻿" + [headers.map(csvCell).join(";"), ...rows.map((r) => headers.map((h) => csvCell((r as Record<string, unknown>)[h])).join(";"))].join("\n");
  return new Response(body, {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="client-hunter.csv"' },
  });
}
