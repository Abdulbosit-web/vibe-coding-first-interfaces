import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Lightbulb, Sparkles } from "lucide-react";
import { analytics, getSetting, loadAll } from "../lib/store";
import { CATEGORY_LABEL } from "../lib/labels";
import { Card, Header } from "../components/ui";
import { HoursChart } from "../components/Charts";

type Row = { key: string; contacted: number; replied: number; interested: number; rate: number };

function Table({ title, rows, label = (k: string) => k }: { title: string; rows: Row[]; label?: (k: string) => string }) {
  return (
    <Card className="overflow-x-auto p-4 md:p-5">
      <h2 className="mb-3 font-bold">{title}</h2>
      {rows.length === 0 ? <p className="muted">Данных пока нет: нужны отправленные сообщения.</p> : (
        <table className="w-full min-w-[420px] text-sm">
          <thead className="text-left text-[11px] uppercase tracking-wider text-white/40"><tr><th className="py-2 font-semibold">Группа</th><th className="font-semibold">Писали</th><th className="font-semibold">Ответили</th><th className="font-semibold">Интерес</th><th className="font-semibold">Ответы</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.key} className="border-t border-white/[.06]">
              <td className="max-w-[220px] truncate py-2.5 pr-2">{label(r.key)}</td><td>{r.contacted}</td><td>{r.replied}</td><td>{r.interested}</td>
              <td><div className="flex items-center gap-2"><div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-tiffanyDeep to-tiffany" style={{ width: `${r.rate}%` }} /></div><span className="text-xs">{r.rate}%</span></div></td>
            </tr>))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

export default function Analytics() {
  const all = useLiveQuery(loadAll, []);
  const [tz, setTz] = useState("Asia/Yakutsk");
  useEffect(() => { getSetting("timezone", "Asia/Yakutsk").then(setTz); }, []);
  if (!all) return null;
  const a = analytics(all, tz);
  const segRows: Row[] = a.segments.map((s) => ({ key: `${CATEGORY_LABEL[s.category] ?? s.category} · ${s.city || "—"}`, contacted: s.contacted, replied: s.replied, interested: s.interested, rate: s.rate }));

  return (
    <div>
      <Header title="Аналитика и Reply Intelligence" sub="Кто отвечает, на что и когда. Выводы строятся только по вашим отправкам и ответам, без выдуманной статистики.">
        <a href="#/companies?view=prospects" className="btn-primary"><Sparkles size={16} /> Reply prospects: {a.prospects.ids.length}</a>
      </Header>
      <Card className="mb-5 p-5 md:p-6">
        <h2 className="mb-3 flex items-center gap-2 font-bold"><Lightbulb size={18} className="text-tiffany" /> Выводы</h2>
        <ul className="space-y-2 text-sm text-white/80">{a.insights.map((t) => <li key={t} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-tiffany" />{t}</li>)}</ul>
      </Card>
      <div className="grid gap-5 xl:grid-cols-2">
        <Table title="По категории бизнеса" rows={a.categories} label={(k) => CATEGORY_LABEL[k] ?? k} />
        <Table title="По городу и категории" rows={segRows} />
        <Table title="По предложенной услуге" rows={a.services} />
        <Card className="p-4 md:p-5">
          <h2 className="mb-1 font-bold">Когда приходят ответы</h2>
          <p className="mb-3 text-xs text-white/45">Часовой пояс {tz}{a.medianDelay !== null ? ` · медианное время до ответа ${a.medianDelay < 1 ? "меньше часа" : `${Math.round(a.medianDelay)} ч`}` : ""}</p>
          {a.hours.length === 0 ? <p className="muted">Ответов пока нет.</p> : <HoursChart data={a.hours} />}
        </Card>
      </div>
    </div>
  );
}
