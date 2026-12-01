import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { FileUp } from "lucide-react";
import { db } from "../lib/db";
import { parseImport } from "../lib/importer";
import { saveCandidates } from "../lib/store";
import type { Candidate } from "../lib/osm";
import type { Category } from "../lib/normalize";
import { CATEGORY_LABEL } from "../lib/labels";
import { Card, Header, useToast } from "../components/ui";

export default function Import() {
  const toast = useToast();
  const campaigns = useLiveQuery(() => db.campaigns.toArray(), []);
  const [opts, setOpts] = useState({ campaignId: "", city: "", country: "Россия", category: "OTHER" });
  const [report, setReport] = useState("");
  const [busy, setBusy] = useState(false);

  async function onFile(file: File) {
    if (file.size > 10 * 1024 * 1024) return toast("Файл больше 10 МБ", "err");
    setBusy(true);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const rep = parseImport(buf, { defaults: { city: opts.city, region: "", country: opts.country, category: opts.category } });
      if (rep.valid.length === 0) { setReport(rep.invalid[0]?.reason ?? "В файле нет строк"); return; }
      const cands: Candidate[] = rep.valid.map((r) => ({ ...r, category: r.category as Category, source: "IMPORT", sourceId: file.name }));
      const camp = opts.campaignId ? await db.campaigns.get(opts.campaignId) : undefined;
      const room = camp ? Math.max(0, camp.limit - (await db.companies.where("campaignId").equals(camp.id).count())) : Infinity;
      const res = await saveCandidates(cands.slice(0, room), opts.campaignId);
      const over = Math.max(0, cands.length - room);
      setReport(`Строк: ${rep.total}. Добавлено: ${res.created}. Дубликатов пропущено: ${res.duplicates + rep.duplicatesInFile}. Без названия: ${rep.invalid.length}.${over ? ` Сверх лимита кампании: ${over}.` : ""}`);
      toast(`Добавлено: ${res.created}`);
    } catch (e) {
      setReport(e instanceof Error ? e.message : "Не удалось прочитать файл");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <Header title="Импорт CSV и Excel" sub="Загрузите свою таблицу компаний. Файл читается прямо в браузере и никуда не отправляется." />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-5 md:p-6">
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><label className="label" htmlFor="camp">Кампания</label>
              <select id="camp" className="input" value={opts.campaignId} onChange={(e) => setOpts({ ...opts, campaignId: e.target.value })}>
                <option value="">Без кампании</option>{campaigns?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select></div>
            <div><label className="label" htmlFor="icity">Город, если нет в файле</label><input id="icity" className="input" value={opts.city} onChange={(e) => setOpts({ ...opts, city: e.target.value })} /></div>
            <div><label className="label" htmlFor="icountry">Страна</label><input id="icountry" className="input" value={opts.country} onChange={(e) => setOpts({ ...opts, country: e.target.value })} /></div>
            <div className="col-span-2"><label className="label" htmlFor="icat">Категория, если нет в файле</label>
              <select id="icat" className="input" value={opts.category} onChange={(e) => setOpts({ ...opts, category: e.target.value })}>
                {Object.entries(CATEGORY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select></div>
          </div>
          <label className={`mt-5 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-tiffany/40 bg-tiffany/[.04] p-8 text-center transition hover:bg-tiffany/[.08] ${busy ? "opacity-50" : ""}`}>
            <FileUp className="text-tiffany" />
            <span className="font-semibold">{busy ? "Загружаем…" : "Выберите файл .csv или .xlsx"}</span>
            <span className="text-xs text-white/45">до 10 МБ</span>
            <input type="file" accept=".csv,.xlsx,.xls" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void onFile(f); e.target.value = ""; }} />
          </label>
          {report && <p className="mt-4 rounded-2xl bg-black/25 p-3 text-sm text-tiffany">{report}</p>}
        </Card>
        <Card className="p-5 md:p-6 text-sm text-white/70">
          <h2 className="mb-2 font-bold text-white">Формат</h2>
          <p>Первая строка — заголовки, на русском или английском:</p>
          <p className="mt-2 rounded-2xl bg-black/30 p-3 font-mono text-xs">название; категория; город; телефон; сайт; instagram; email; адрес</p>
          <ul className="mt-3 list-inside list-disc space-y-1.5">
            <li>Обязательна только колонка с названием.</li>
            <li>Дубликаты (название + город + телефон или сайт) пропускаются, в том числе уже сохранённые.</li>
            <li>Категории понимаются словами: кафе, салон, магазин, услуги.</li>
            <li>Пишите только тем, кто указал контакт публично или разрешил связь.</li>
          </ul>
        </Card>
      </div>
    </div>
  );
}
