import { useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Download, EyeOff, Eye, Loader2, ScanSearch, Sparkles, SlidersHorizontal } from "lucide-react";
import { db } from "../lib/db";
import { analytics, exportRows, loadAll, updateCompany, type CompanyWithMsgs } from "../lib/store";
import { analyzeMany } from "../lib/batch";
import { exportCsv, exportXlsx } from "../lib/exporter";
import { CATEGORY_LABEL } from "../lib/labels";
import { STAGE_LABEL, STATUS_LABEL, type LeadStatus } from "../lib/types";
import { Card, Empty, Header, Score, StatusPill, useToast } from "../components/ui";

type F = { q: string; city: string; category: string; status: string; site: string; insta: string; menu: string; catalog: string; contact: string; campaign: string; min: number; excluded: boolean };
const EMPTY: F = { q: "", city: "", category: "", status: "", site: "", insta: "", menu: "", catalog: "", contact: "", campaign: "", min: 0, excluded: false };

function match(c: CompanyWithMsgs, f: F) {
  const a = c.analysis;
  if (f.excluded !== c.excluded) return false;
  if (f.q && !`${c.name} ${c.phone} ${c.address}`.toLowerCase().includes(f.q.toLowerCase())) return false;
  if (f.city && c.city !== f.city) return false;
  if (f.category && c.category !== f.category) return false;
  if (f.status && c.status !== f.status) return false;
  if (f.campaign && c.campaignId !== f.campaign) return false;
  if (f.site === "none" && c.website) return false;
  if (f.site === "has" && !c.website) return false;
  if (f.insta === "yes" && !c.instagram) return false;
  if (f.insta === "no" && c.instagram) return false;
  if (f.menu === "no" && a?.hasMenuOrPrices) return false;
  if (f.menu === "yes" && !a?.hasMenuOrPrices) return false;
  if (f.catalog === "no" && a?.hasCatalog) return false;
  if (f.catalog === "yes" && !a?.hasCatalog) return false;
  if (f.contact === "yes" && !(c.phone || c.email || c.whatsapp || c.telegram)) return false;
  if (c.score < f.min) return false;
  return true;
}

export default function Companies({ view }: { view: string }) {
  const toast = useToast();
  const all = useLiveQuery(loadAll, []);
  const campaigns = useLiveQuery(() => db.campaigns.toArray(), []);
  const [f, setF] = useState<F>(EMPTY);
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState("");
  const abort = useRef<AbortController | null>(null);

  const prospects = useMemo(() => (all && view === "prospects" ? analytics(all, "UTC").prospects : null), [all, view]);
  const list = useMemo(() => {
    if (!all) return [];
    if (prospects) { const ids = new Set(prospects.ids); return all.filter((c) => ids.has(c.id)).sort((a, b) => b.score - a.score); }
    if (view === "due") return all.filter((c) => c.nextActionAt && c.nextActionAt <= Date.now() && !c.doNotContact).sort((a, b) => b.score - a.score);
    return all.filter((c) => match(c, f)).sort((a, b) => b.score - a.score || b.createdAt - a.createdAt);
  }, [all, f, view, prospects]);
  if (!all || !campaigns) return null;

  const cities = [...new Set(all.map((c) => c.city).filter(Boolean))].sort();
  const allSel = list.length > 0 && list.every((c) => sel.has(c.id));
  const chosen = list.filter((c) => sel.has(c.id));

  async function analyze() {
    const ids = (chosen.length ? chosen : list.filter((c) => !c.analyzedAt)).slice(0, 200).map((c) => c.id);
    if (!ids.length) return toast("Все компании в списке уже проверены");
    abort.current = new AbortController();
    setBusy(`Проверяем 0 из ${ids.length}`);
    const r = await analyzeMany(ids, (d, t) => setBusy(`Проверяем ${d} из ${t}`), abort.current.signal);
    setBusy("");
    if (r.error) toast(r.error, "err"); else toast(`Проверено: ${r.done}`);
  }

  async function setExcluded(v: boolean) {
    for (const c of chosen) await updateCompany(c.id, { excluded: v });
    setSel(new Set());
    toast(v ? `Исключено: ${chosen.length}` : `Возвращено: ${chosen.length}`);
  }

  const rows = () => exportRows(chosen.length ? chosen : list, campaigns);
  const sel1 = (k: keyof F, opts: [string, string][], label: string) => (
    <select aria-label={label} className="input" value={String(f[k])} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
      {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );

  return (
    <div>
      <Header
        title={view === "prospects" ? "REPLY PROSPECTS" : view === "due" ? "Пора написать" : "Компании"}
        sub={view === "prospects" ? "Ещё не тронутые компании из групп (категория + город), которые отвечают чаще среднего." : view === "due" ? "Компании, которым по плану пора отправить повторное сообщение." : `${list.length} из ${all.filter((c) => !c.excluded).length}. Сортировка по рейтингу.`}>
        <a href="#/companies" className={`btn-ghost btn-sm ${!view ? "border-tiffany/40 text-tiffany" : ""}`}>Все</a>
        <a href="#/companies?view=prospects" className={`btn-ghost btn-sm ${view === "prospects" ? "border-tiffany/40 text-tiffany" : ""}`}><Sparkles size={14} /> Reply prospects</a>
        <a href="#/companies?view=due" className={`btn-ghost btn-sm ${view === "due" ? "border-tiffany/40 text-tiffany" : ""}`}>Пора написать</a>
      </Header>

      {prospects && prospects.basis.length === 0 && (
        <Card className="mb-4 p-4 text-sm text-white/70">Пока мало данных: нужно хотя бы 5 компаний одной категории и города с отправленными сообщениями и хотя бы один ответ. Тогда здесь появятся похожие компании.</Card>
      )}
      {prospects && prospects.basis.length > 0 && (
        <Card className="mb-4 p-4 text-sm text-white/70">Основание: {prospects.basis.map((s) => `${CATEGORY_LABEL[s.category] ?? s.category}, ${s.city || "город не указан"} — ${s.rate}% ответов (${s.replied} из ${s.contacted})`).join("; ")}.</Card>
      )}

      {!view && (
        <Card className="mb-4 p-3">
          <div className="flex flex-wrap gap-2">
            <input className="input min-w-[200px] flex-1" placeholder="Поиск: название, телефон, адрес" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
            <button className="btn-ghost" onClick={() => setOpen(!open)}><SlidersHorizontal size={16} /> Фильтры</button>
          </div>
          {open && (
            <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-6">
              {sel1("city", [["", "Все города"], ...cities.map((c) => [c, c] as [string, string])], "Город")}
              {sel1("category", [["", "Все категории"], ...Object.entries(CATEGORY_LABEL)], "Категория")}
              {sel1("status", [["", "Все статусы"], ...(Object.keys(STATUS_LABEL) as LeadStatus[]).map((s) => [s, STATUS_LABEL[s]] as [string, string])], "Статус")}
              {sel1("site", [["", "Сайт: любой"], ["none", "Без сайта"], ["has", "Есть сайт"]], "Сайт")}
              {sel1("insta", [["", "Instagram: любой"], ["yes", "Есть Instagram"], ["no", "Нет Instagram"]], "Instagram")}
              {sel1("menu", [["", "Онлайн-меню: любое"], ["no", "Меню/цен нет"], ["yes", "Меню/цены есть"]], "Онлайн-меню")}
              {sel1("catalog", [["", "Каталог: любой"], ["no", "Каталога нет"], ["yes", "Каталог есть"]], "Каталог")}
              {sel1("contact", [["", "Контакты: любые"], ["yes", "Есть публичный контакт"]], "Контакты")}
              {sel1("campaign", [["", "Все кампании"], ...campaigns.map((c) => [c.id, c.name] as [string, string])], "Кампания")}
              <label className="flex items-center gap-2 px-1 text-xs text-white/60">Рейтинг от
                <input type="number" min={0} max={100} className="input w-20" value={f.min} onChange={(e) => setF({ ...f, min: Number(e.target.value) || 0 })} /></label>
              <label className="flex items-center gap-2 px-1 text-xs text-white/60"><input type="checkbox" checked={f.excluded} onChange={(e) => setF({ ...f, excluded: e.target.checked })} /> Показать исключённые</label>
              <button className="btn-ghost btn-sm" onClick={() => setF(EMPTY)}>Сбросить</button>
            </div>
          )}
        </Card>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 px-2 text-xs text-white/60"><input type="checkbox" checked={allSel} onChange={() => setSel(allSel ? new Set() : new Set(list.map((c) => c.id)))} /> Выбрать все ({chosen.length})</label>
        {busy ? (
          <button className="btn-ghost btn-sm" onClick={() => abort.current?.abort()}><Loader2 size={14} className="animate-spin" /> {busy} · остановить</button>
        ) : (
          <button className="btn-primary btn-sm" onClick={analyze}><ScanSearch size={14} /> {chosen.length ? `Проверить выбранные (${chosen.length})` : "Проверить непроверенные"}</button>
        )}
        {chosen.length > 0 && (f.excluded
          ? <button className="btn-ghost btn-sm" onClick={() => setExcluded(false)}><Eye size={14} /> Вернуть</button>
          : <button className="btn-ghost btn-sm" onClick={() => setExcluded(true)}><EyeOff size={14} /> Исключить</button>)}
        <span className="flex-1" />
        <button className="btn-ghost btn-sm" onClick={() => exportCsv(rows())}><Download size={14} /> CSV</button>
        <button className="btn-ghost btn-sm" onClick={() => exportXlsx(rows())}><Download size={14} /> Excel</button>
      </div>

      {list.length === 0 ? (
        <Empty title="Компаний не найдено">{all.length === 0 ? <>Начните с <a className="text-tiffany underline" href="#/search">поиска</a> или <a className="text-tiffany underline" href="#/import">импорта</a>.</> : "Измените фильтры."}</Empty>
      ) : (
        <div className="grid gap-2">
          {list.slice(0, 400).map((c) => (
            <div key={c.id} className="glass glass-hover flex items-center gap-3 p-3 md:px-4">
              <input type="checkbox" aria-label={`Выбрать ${c.name}`} checked={sel.has(c.id)} onChange={() => { const n = new Set(sel); n.has(c.id) ? n.delete(c.id) : n.add(c.id); setSel(n); }} />
              <Score v={c.score} />
              <a href={`#/company/${c.id}`} className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="truncate font-semibold">{c.name}</span>
                  <StatusPill s={c.status} />
                  {!c.website && <span className="pill border-tiffany/40 text-tiffany">нет сайта</span>}
                  {c.analysis && c.analysis.issues.length > 0 && c.website && <span className="pill border-white/15 text-white/50">проблем: {c.analysis.issues.length}</span>}
                </div>
                <div className="mt-0.5 truncate text-xs text-white/45">{CATEGORY_LABEL[c.category] ?? c.category} · {c.city || "город не указан"} · {STAGE_LABEL[c.stage]}{c.nextAction ? ` · ${c.nextAction}` : ""}</div>
              </a>
            </div>
          ))}
          {list.length > 400 && <p className="muted p-2">Показаны первые 400. Уточните фильтры или выгрузите всё в Excel.</p>}
        </div>
      )}
    </div>
  );
}
