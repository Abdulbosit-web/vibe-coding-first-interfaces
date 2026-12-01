import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { analyzeCompany } from "@/lib/service";

export const runtime = "nodejs";
export const maxDuration = 120;

// Пакетный анализ: не больше 20 сайтов за запуск, по 3 одновременно, таймаут каждого 8 секунд.
export async function POST() {
  const list = await db.company.findMany({ where: { analyzedAt: null }, take: 20, select: { id: true } });
  let done = 0;
  for (let i = 0; i < list.length; i += 3) {
    const chunk = list.slice(i, i + 3);
    await Promise.all(chunk.map((c) => analyzeCompany(c.id).then(() => done++).catch(() => undefined)));
  }
  return NextResponse.json({ analyzed: done, remaining: (await db.company.count({ where: { analyzedAt: null } })) });
}
