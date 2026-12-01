import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { STAGE_LABEL, type Stage } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await db.campaign.findUnique({ where: { id }, include: { companies: { orderBy: { score: "desc" }, take: 300 } } });
  if (!c) notFound();
  return (
    <div className="space-y-4">
      <header>
        <Link href="/campaigns" className="text-xs text-white/50 hover:text-tiffany">← кампании</Link>
        <h1 className="text-2xl font-semibold">{c.name}</h1>
        <p className="text-sm text-white/50">Статус: {c.status} · компаний {c.companies.length} из лимита {c.limit}</p>
        {c.notes && <p className="mt-2 text-sm text-white/60">{c.notes}</p>}
      </header>
      <div className="glass overflow-x-auto">
        <table className="w-full min-w-[500px] text-sm">
          <thead className="text-left text-xs uppercase text-white/45"><tr className="border-b border-white/10"><th className="p-3">Рейтинг</th><th className="p-3">Компания</th><th className="p-3">Этап</th></tr></thead>
          <tbody>
            {c.companies.map((x) => (
              <tr key={x.id} className="border-b border-white/5"><td className="p-3 text-tiffany">{x.score}</td>
                <td className="p-3"><Link href={`/companies/${x.id}`} className="hover:text-tiffany">{x.name}</Link></td>
                <td className="p-3 text-white/70">{STAGE_LABEL[x.stage as Stage]}</td></tr>
            ))}
            {c.companies.length === 0 && <tr><td className="p-6 text-center text-white/50" colSpan={3}>В кампании пока нет компаний. Загрузите файл на странице «Импорт».</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
