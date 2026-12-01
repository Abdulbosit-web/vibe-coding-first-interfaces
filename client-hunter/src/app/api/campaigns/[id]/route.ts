import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { log } from "@/lib/service";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = (await req.json().catch(() => ({}))) as { status?: string };
  if (!["ACTIVE", "PAUSED", "STOPPED"].includes(b.status ?? "")) return NextResponse.json({ error: "status не подходит" }, { status: 400 });
  const c = await db.campaign.update({ where: { id }, data: { status: b.status as "ACTIVE" | "PAUSED" | "STOPPED" } });
  await log("CAMPAIGN_STATUS", "Campaign", id, { status: c.status });
  return NextResponse.json({ campaign: c });
}
