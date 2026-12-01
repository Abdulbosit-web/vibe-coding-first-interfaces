import { NextResponse } from "next/server";
import { parseImport } from "@/lib/importer";
import { importRows } from "@/lib/service";

export const runtime = "nodejs";

const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "Файл не передан" }, { status: 400 });
    if (file.size > MAX_BYTES) return NextResponse.json({ error: "Файл больше 10 МБ" }, { status: 413 });
    const campaignId = String(form.get("campaignId") ?? "") || null;
    const buf = Buffer.from(await file.arrayBuffer());
    const parsed = parseImport(buf, {
      defaults: {
        country: String(form.get("country") ?? ""),
        region: String(form.get("region") ?? ""),
        city: String(form.get("city") ?? ""),
        category: String(form.get("category") ?? "OTHER"),
      },
    });
    if (parsed.valid.length === 0 && parsed.invalid.length) {
      return NextResponse.json({ error: parsed.invalid[0].reason, parsed }, { status: 422 });
    }
    const result = await importRows(parsed.valid, campaignId);
    return NextResponse.json({
      total: parsed.total,
      invalid: parsed.invalid.length,
      duplicatesInFile: parsed.duplicatesInFile,
      ...result,
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Ошибка импорта" }, { status: 500 });
  }
}
