import { NextResponse } from "next/server";
import { setLeadFields } from "@/lib/service";
import { STAGES, type Stage } from "@/lib/types";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const stage = typeof body.stage === "string" && (STAGES as string[]).includes(body.stage) ? (body.stage as Stage) : undefined;
  try {
    await setLeadFields(id, {
      stage,
      comments: typeof body.comments === "string" ? body.comments.slice(0, 4000) : undefined,
      consentToContact: typeof body.consentToContact === "boolean" ? body.consentToContact : undefined,
      doNotContact: typeof body.doNotContact === "boolean" ? body.doNotContact : undefined,
      converted: body.converted === true,
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Компания не найдена" }, { status: 404 });
  }
}
