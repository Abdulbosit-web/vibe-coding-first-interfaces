import { NextResponse } from "next/server";
import { addMessage } from "@/lib/service";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { direction?: string; body?: string; channel?: string; language?: string };
  const text = (body.body ?? "").trim();
  if (!text) return NextResponse.json({ error: "Текст пустой" }, { status: 400 });
  if (body.direction !== "OUT" && body.direction !== "IN") return NextResponse.json({ error: "direction: OUT или IN" }, { status: 400 });
  const msg = await addMessage(id, { direction: body.direction, body: text.slice(0, 4000), channel: body.channel, language: body.language });
  return NextResponse.json({ message: msg });
}
