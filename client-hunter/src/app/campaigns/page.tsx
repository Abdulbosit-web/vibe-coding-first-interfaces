import Link from "next/link";
import { db } from "@/lib/db";
import { CampaignForm, CampaignStatus } from "./CampaignForm";

export const dynamic = "force-dynamic";

export default async function Campaigns() {
  const list = await db.campaign.findMany({ orderBy: { createdAt: "desc" }, include: { _count: { select: { companies: true } } } });
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
      <section className="space-y-3">
        <header>
          <h1 className="text-2xl font-semibold">Кампании</h1>
          <p className="text-sm text-white/50">Поиск здесь — это импорт файла в кампанию. Поиск через Google Places подключается отдельно в настройках.</p>
        </header>
        {list.length === 0 && <div className="glass p-5 text-sm text-white/60">Кампаний пока нет. Создайте первую справа.</div>}
        {list.map((c) => (
          <div key={c.id} className="glass p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Link href={`/campaigns/${c.id}`} className="font-medium hover:text-tiffany">{c.name}</Link>
                <div className="text-xs text-white/45">{[c.country, c.city, c.category].filter(Boolean).join(" · ") || "параметры не заданы"} · лимит {c.limit}</div>
              </div>
              <CampaignStatus id={c.id} status={c.status} />
            </div>
            <div className="mt-2 text-xs text-white/50">Компаний: {c._count.companies}</div>
          </div>
        ))}
      </section>
      <section className="glass h-fit p-5">
        <h2 className="mb-3 font-medium">Новая кампания</h2>
        <CampaignForm />
      </section>
    </div>
  );
}
