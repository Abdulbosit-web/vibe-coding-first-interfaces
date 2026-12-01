import Link from "next/link";
import { dashboardStats } from "@/lib/service";
import { aggregate, PERIOD_DAYS, type Period } from "@/lib/buckets";
import { ActivityChart } from "@/components/Charts";
import { Stat } from "@/components/Stat";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const sp = await searchParams;
  const period: Period = sp.period === "week" || sp.period === "month" ? sp.period : "day";
  const s = await dashboardStats(PERIOD_DAYS[period]);
  const series = aggregate(s.series, period);
  const tabs: [Period, string][] = [["day", "По дням"], ["week", "По неделям"], ["month", "По месяцам"]];
  const empty = s.total === 0;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold">Дашборд</h1>
        <p className="text-sm text-white/50">Цифры считаются из базы. Если данных нет, будет ноль, а не выдуманная статистика.</p>
      </header>

      {empty ? (
        <div className="glass p-6">
          <p className="text-white/80">Компаний пока нет. Начните с <Link className="text-tiffany underline" href="/import">импорта CSV или Excel</Link>.</p>
        </div>
      ) : null}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat i={0} label="Всего найдено" value={s.total} />
        <Stat i={1} label="Проверено сайтов" value={s.analyzed} />
        <Stat i={2} label="Без сайта" value={s.noSite} hint="поле «Сайт» пустое" />
        <Stat i={3} label="Потенциальных" value={s.potential} hint="рейтинг от 50, не отказ и не заказ" />
        <Stat i={4} label="Отправлено обращений" value={s.outs} />
        <Stat i={5} label="Получено ответов" value={s.ins} />
        <Stat i={6} label="Заинтересованы (HOT)" value={s.interested} />
        <Stat i={7} label="Активных переговоров" value={s.negotiating} />
        <Stat i={8} label="Заказов" value={s.orders} />
        <Stat i={9} label="Процент ответов" value={`${s.replyRate}%`} hint="от компаний, которым писали" />
        <Stat i={10} label="Конверсия в заказ" value={`${s.conversion}%`} hint="заказы / написали" />
      </section>

      <section className="glass p-4 md:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-medium">Активность</h2>
          <div className="flex gap-1 rounded-xl bg-white/5 p-1">
            {tabs.map(([p, label]) => (
              <Link key={p} href={`/?period=${p}`} className={`rounded-lg px-3 py-1.5 text-xs ${period === p ? "bg-tiffany/20 text-tiffany" : "text-white/60"}`}>
                {label}
              </Link>
            ))}
          </div>
        </div>
        <ActivityChart data={series} />
      </section>
    </div>
  );
}
