import { useLiveQuery } from "dexie-react-hooks";
import { Play, Square, Radar } from "lucide-react";
import { db, type CampaignStatus } from "../lib/db";
import { stopAllCampaigns } from "../lib/store";
import { CATEGORY_LABEL } from "../lib/labels";
import { Card, Empty, Header, useToast } from "../components/ui";

const ST: Record<CampaignStatus, [string, string]> = {
  DRAFT: ["Черновик", "border-white/15 text-white/60"], RUNNING: ["Идёт поиск", "border-tiffany/60 text-tiffany"],
  PAUSED: ["Ошибка, на паузе", "border-amber-200/40 text-amber-100"], STOPPED: ["Остановлена", "border-rose-300/40 text-rose-200"],
  DONE: ["Завершена", "border-sky-300/30 text-sky-200"],
};

export default function Campaigns() {
  const toast = useToast();
  const list = useLiveQuery(() => db.campaigns.orderBy("createdAt").reverse().toArray(), []);
  const counts = useLiveQuery(async () => {
    const m = new Map<string, number>();
    await db.companies.each((c) => { if (c.campaignId) m.set(c.campaignId, (m.get(c.campaignId) ?? 0) + 1); });
    return m;
  }, []);
  if (!list || !counts) return null;
  return (
    <div>
      <Header title="Кампании" sub="Кампания — это город, категории и фильтры поиска. Её можно перезапустить, остановить и посмотреть найденных.">
        <a href="#/search" className="btn-primary"><Radar size={16} /> Новая кампания</a>
        <button className="btn-danger" onClick={async () => toast(`Остановлено кампаний: ${await stopAllCampaigns()}`)}><Square size={16} /> Остановить все</button>
      </Header>
      {list.length === 0 ? <Empty title="Кампаний пока нет">Запустите первый поиск.</Empty> : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((c, i) => (
            <Card key={c.id} tilt delay={i * 0.03} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate font-bold">{c.name}</div>
                  <div className="mt-1 text-xs text-white/45">{[c.country, c.region, c.city].filter(Boolean).join(", ")} · {c.categories.map((x) => CATEGORY_LABEL[x] ?? x).join(", ")}</div>
                </div>
                <span className={`pill ${ST[c.status][1]}`}>{ST[c.status][0]}</span>
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-2xl bg-black/20 p-2"><div className="text-lg font-extrabold">{c.found}</div><div className="text-[10px] text-white/45">найдено</div></div>
                <div className="rounded-2xl bg-black/20 p-2"><div className="text-lg font-extrabold text-tiffany">{counts.get(c.id) ?? 0}</div><div className="text-[10px] text-white/45">в базе</div></div>
                <div className="rounded-2xl bg-black/20 p-2"><div className="text-lg font-extrabold">{c.limit}</div><div className="text-[10px] text-white/45">лимит</div></div>
              </div>
              {c.lastError && <p className="mt-3 text-xs text-amber-100/80">{c.lastError}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <a className="btn-ghost btn-sm" href={`#/search?campaign=${c.id}`}><Play size={14} /> Запустить снова</a>
                {c.status === "RUNNING" && <button className="btn-danger btn-sm" onClick={() => db.campaigns.update(c.id, { status: "STOPPED" })}><Square size={14} /> Стоп</button>}
                <a className="btn-ghost btn-sm" href="#/companies">Компании</a>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
