import { replyAnalytics } from "@/lib/service";
import { REPLY_PROSPECTS_NOTE } from "@/lib/prospects";

export const dynamic = "force-dynamic";

function Table({ title, rows }: { title: string; rows: { key: string; contacted: number; replied: number; interested: number; rate: number }[] }) {
  return (
    <div className="glass overflow-x-auto p-4">
      <h2 className="mb-3 font-medium">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-white/50">Данных пока нет.</p> : (
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase text-white/45"><tr><th className="py-2">Группа</th><th>Писали</th><th>Ответили</th><th>Интерес</th><th>Доля ответов</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-white/5"><td className="py-2">{r.key}</td><td>{r.contacted}</td><td>{r.replied}</td><td>{r.interested}</td>
                <td><div className="flex items-center gap-2"><div className="h-1.5 w-24 overflow-hidden rounded bg-white/10"><div className="h-full bg-tiffany" style={{ width: `${r.rate}%` }} /></div>{r.rate}%</div></td></tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default async function Analytics() {
  const tz = process.env.TIMEZONE || "Asia/Yakutsk";
  const a = await replyAnalytics(tz);
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold">Аналитика и Reply Intelligence</h1>
        <p className="text-sm text-white/50">Выводы считаются только из ваших отправок и ответов. {REPLY_PROSPECTS_NOTE}</p>
      </header>
      <div className="glass p-5">
        <h2 className="mb-2 font-medium">Выводы</h2>
        <ul className="list-inside list-disc space-y-1 text-sm text-white/80">
          {a.insights.map((t) => <li key={t}>{t}</li>)}
        </ul>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Table title="По категории бизнеса" rows={a.categories} />
        <Table title="По предлагаемой услуге" rows={a.services} />
      </div>
      <div className="glass p-4">
        <h2 className="mb-3 font-medium">Ответы по часам ({tz})</h2>
        {a.hours.length === 0 ? <p className="text-sm text-white/50">Ответов пока нет.</p> : (
          <div className="flex flex-wrap gap-2 text-xs">
            {a.hours.map((h) => <span key={h.hour} className="pill border-tiffany/30 text-tiffany">{String(h.hour).padStart(2, "0")}:00 · {h.count}</span>)}
          </div>
        )}
      </div>
    </div>
  );
}
