import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { log } from "@/lib/service";

export async function POST(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const name = String(b.name ?? "").trim();
  if (!name) return NextResponse.json({ error: "Укажите название кампании" }, { status: 400 });
  const limit = Math.min(5000, Math.max(1, Number(b.limit) || 200));
  const c = await db.campaign.create({
    data: {
      name: name.slice(0, 120),
      country: String(b.country ?? ""), region: String(b.region ?? ""), city: String(b.city ?? ""),
      category: String(b.category ?? ""), notes: String(b.notes ?? "").slice(0, 2000), limit,
    },
  });
  await log("CAMPAIGN_CREATED", "Campaign", c.id, { name: c.name });
  return NextResponse.json({ campaign: c });
}
