import { NextResponse } from "next/server";
import { analyzeCompany } from "@/lib/service";

export const runtime = "nodejs";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const analysis = await analyzeCompany(id);
  if (!analysis) return NextResponse.json({ error: "Компания не найдена" }, { status: 404 });
  return NextResponse.json({ analysis });
}
