import { lazy, Suspense, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowRight, BellRing, FileUp, LineChart, Megaphone, Radar } from "lucide-react";
import { loadAll, dashboard } from "../lib/store";
import { aggregate, type Period } from "../lib/buckets";
import { Card, Header, Stat } from "../components/ui";
const ActivityChart = lazy(() => import("../components/Charts").then((m) => ({ default: m.ActivityChart })));

export default function Dashboard() {
  const all = useLiveQuery(loadAll, []);
  const [period, setPeriod] = useState<Period>("day");
  if (!all) return null;
  const s = dashboard(all);
  const series = aggregate(s.series, period);
  const due = all.filter((c) => c.nextActionAt && c.nextActionAt <= Date.now() && !c.doNotContact).sort((a, b) => b.score - a.score).slice(0, 5);
  const hot = all.filter((c) => c.status === "HOT" || c.status === "WARM").sort((a, b) => b.score - a.score).slice(0, 5);

  return (
    <div>
      <Header title="Дашборд" sub="Все цифры считаются из ваших данных. Пока данных нет, будут нули, а не выдуманная статистика." />

      {all.length === 0 && (
        <Card className="mb-5 overflow-hidden p-6 md:p-8">
          <div className="max-w-xl">
            <div className="text-[11px] font-extrabold uppercase tracking-[.25em] text-tiffany">Начало</div>
            <h2 className="mt-2 text-xl font-extrabold md:text-2xl">Найдите первые компании без сайта</h2>
            <p className="muted mt-2">Выберите город и категорию. Поиск идёт по открытым данным OpenStreetMap и бесплатен. Можно также загрузить свою таблицу.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <a href="#/search" className="btn-primary"><Radar size={16} /> Начать поиск</a>
              <a href="#/import" className="btn-ghost"><FileUp size={16} /> Импорт CSV / Excel</a>
            </div>
          </div>
        </Card>
      )}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat i={0} label="Всего найдено" value={s.total} />
        <Stat i={1} label="Проверено сайтов" value={s.analyzed} />
        <Stat i={2} label="Без сайта" value={s.noSite} />
        <Stat i={3} label="Потенциальных" value={s.potential} hint="рейтинг от 50" accent />
        <Stat i={4} label="Отправлено" value={s.sent} />
        <Stat i={5} label="Ответов" value={s.replies} />
        <Stat i={6} label="Заинтересованы" value={s.interested} hint="статус HOT" accent />
        <Stat i={7} label="Переговоры" value={s.negotiating} />
        <Stat i={8} label="Заказов" value={s.orders} accent />
        <Stat i={9} label="Процент ответов" value={`${s.replyRate}%`} hint="от компаний, которым писали" />
        <Stat i={10} label="Конверсия" value={`${s.conversion}%`} hint="заказы / написали" />
        <Stat i={11} label="Пора написать" value={s.due} hint="follow-up по плану" />
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <Card className="p-4 md:p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold">Активность</h2>
            <div className="flex gap-1 rounded-2xl bg-black/25 p-1">
              {([["day", "Дни"], ["week", "Недели"], ["month", "Месяцы"]] as const).map(([p, l]) => (
                <button key={p} onClick={() => setPeriod(p)} className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${period === p ? "bg-tiffany/20 text-tiffany" : "text-white/50 hover:text-white"}`}>{l}</button>
              ))}
            </div>
          </div>
          <Suspense fallback={<div className="h-64" />}><ActivityChart data={series} /></Suspense>
          <div className="mt-2 flex gap-4 text-xs text-white/50"><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-tiffanyDeep" />Отправлено</span><span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#f5c38a]" />Ответы</span></div>
        </Card>

        <div className="space-y-5">
          <Card className="p-4 md:p-5">
            <h2 className="mb-3 flex items-center gap-2 font-bold"><BellRing size={16} className="text-tiffany" /> Пора написать</h2>
            {due.length === 0 ? <p className="muted">Повторных обращений на сегодня нет.</p> : due.map((c) => (
              <a key={c.id} href={`#/company/${c.id}`} className="flex items-center justify-between gap-2 rounded-2xl px-2 py-2 text-sm hover:bg-white/[.04]">
                <span className="truncate">{c.name}</span><span className="shrink-0 text-xs text-white/45">{c.nextAction}</span>
              </a>
            ))}
          </Card>
          <Card className="p-4 md:p-5">
            <h2 className="mb-3 font-bold">Горячие и тёплые</h2>
            {hot.length === 0 ? <p className="muted">Пока никто не проявил интерес.</p> : hot.map((c) => (
              <a key={c.id} href={`#/company/${c.id}`} className="flex items-center justify-between gap-2 rounded-2xl px-2 py-2 text-sm hover:bg-white/[.04]">
                <span className="truncate">{c.name}</span><span className="text-xs font-bold text-tiffany">{c.status}</span>
              </a>
            ))}
          </Card>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[["#/campaigns", "Кампании", Megaphone], ["#/import", "Импорт CSV / Excel", FileUp], ["#/analytics", "Аналитика ответов", LineChart]].map(([href, label, Icon]) => {
          const I = Icon as typeof Megaphone;
          return (
            <a key={href as string} href={href as string} className="glass glass-hover flex items-center justify-between px-5 py-4 text-sm font-semibold">
              <span className="flex items-center gap-3"><I size={18} className="text-tiffany" />{label as string}</span><ArrowRight size={16} className="text-white/40" />
            </a>
          );
        })}
      </div>
    </div>
  );
}
