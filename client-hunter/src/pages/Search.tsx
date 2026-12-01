import { useEffect, useMemo, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Globe, Loader2, Phone, Play, Save, Square, Check } from "lucide-react";
import { db } from "../lib/db";
import { findArea, searchOsm, type Candidate } from "../lib/osm";
import { createCampaign, existingKeys, saveCandidates, log } from "../lib/store";
import { searchPlaces, serverStatus, type ServerStatus } from "../lib/api";
import { dedupKey, normalizePhone, normalizeWebsite, toSiteUrl, type Category } from "../lib/normalize";
import { CATEGORY_LABEL, SEARCH_WORD } from "../lib/labels";
import { Card, Header, useToast } from "../components/ui";

type Cat = Exclude<Category, "OTHER">;
const CATS: Cat[] = ["RESTAURANT", "BEAUTY", "SHOP", "SERVICE"];
type Row = Candidate & { exists: boolean; picked: boolean };

export default function Search() {
  const toast = useToast();
  const prefillId = new URLSearchParams(location.hash.split("?")[1] ?? "").get("campaign");
  const prefill = useLiveQuery(() => (prefillId ? db.campaigns.get(prefillId) : undefined), [prefillId]);
  const [f, setF] = useState({ name: "", country: "Россия", region: "", city: "", limit: 150, siteFilter: "any" as "any" | "none" | "has", requirePhone: true, source: "osm" as "osm" | "google" });
  const [cats, setCats] = useState<Cat[]>(["BEAUTY"]);
  const [rows, setRows] = useState<Row[]>([]);
  const [progress, setProgress] = useState("");
  const [running, setRunning] = useState(false);
  const [campaignId, setCampaignId] = useState("");
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => { serverStatus().then(setStatus); }, []);
  useEffect(() => {
    if (!prefill) return;
    setF((x) => ({ ...x, name: prefill.name, country: prefill.country, region: prefill.region, city: prefill.city, limit: prefill.limit, siteFilter: prefill.siteFilter, requirePhone: prefill.requirePhone }));
    setCats(prefill.categories.filter((c): c is Cat => (CATS as string[]).includes(c)));
    setCampaignId(prefill.id);
  }, [prefill]);

  const picked = rows.filter((r) => r.picked && !r.exists);
  const stats = useMemo(() => ({
    total: rows.length,
    noSite: rows.filter((r) => !r.website).length,
    exists: rows.filter((r) => r.exists).length,
  }), [rows]);

  const passes = (c: Candidate) =>
    (f.siteFilter === "any" || (f.siteFilter === "none" ? !c.website : Boolean(c.website))) &&
    (!f.requirePhone || Boolean(c.phone || c.whatsapp || c.email || c.telegram));

  async function addBatch(list: Candidate[]) {
    const fresh = list.filter(passes);
    const ex = await existingKeys(fresh.map((c) => c.dedupKey));
    setRows((prev) => {
      const have = new Set(prev.map((r) => r.dedupKey));
      const add = fresh.filter((c) => !have.has(c.dedupKey)).map((c) => ({ ...c, exists: ex.has(c.dedupKey), picked: !ex.has(c.dedupKey) }));
      return [...prev, ...add].sort((a, b) => Number(a.exists) - Number(b.exists) || Number(Boolean(a.website)) - Number(Boolean(b.website)));
    });
    return fresh.length;
  }

  async function run() {
    if (!f.city.trim() || cats.length === 0) return toast("Укажите город и хотя бы одну категорию", "err");
    setRows([]);
    setRunning(true);
    const ac = new AbortController();
    ctrl.current = ac;
    const name = f.name.trim() || `${cats.map((c) => CATEGORY_LABEL[c]).join(", ")} — ${f.city.trim()}`;
    let id = campaignId;
    if (!id) {
      const c = await createCampaign({ name, country: f.country, region: f.region, city: f.city.trim(), categories: cats, limit: f.limit, siteFilter: f.siteFilter, requirePhone: f.requirePhone });
      id = c.id;
      setCampaignId(id);
    }
    await db.campaigns.update(id, { status: "RUNNING", lastError: "" });
    let found = 0;
    try {
      if (f.source === "osm") {
        setProgress("Ищем город…");
        const area = await findArea(f.city.trim(), f.country.trim(), ac.signal);
        for (const cat of cats) {
          if ((await db.campaigns.get(id))?.status === "STOPPED") throw new DOMException("stop", "AbortError");
          setProgress(`${CATEGORY_LABEL[cat]}: загружаем из OpenStreetMap…`);
          const list = await searchOsm(area, cat, { city: f.city.trim(), region: f.region, country: f.country, limit: f.limit }, ac.signal);
          found += await addBatch(list.slice(0, f.limit));
        }
      } else {
        for (const cat of cats) {
          let token: string | undefined;
          let got = 0;
          do {
            if (ac.signal.aborted || (await db.campaigns.get(id))?.status === "STOPPED") throw new DOMException("stop", "AbortError");
            setProgress(`${CATEGORY_LABEL[cat]}: Google Places, загружено ${got}…`);
            const r = await searchPlaces(`${SEARCH_WORD[cat]} ${f.city.trim()}`, token);
            const list: Candidate[] = r.places.map((p) => {
              const phone = normalizePhone(p.phone), website = toSiteUrl(p.website);
              return {
                name: p.name, category: cat, country: f.country, region: f.region, city: f.city.trim(), address: p.address,
                phone, email: "", website, instagram: "", telegram: "", whatsapp: "", source: "GOOGLE", sourceId: p.placeId,
                dedupKey: dedupKey({ name: p.name, city: f.city.trim(), phone, website: normalizeWebsite(website) }),
              };
            });
            got += list.length;
            found += await addBatch(list);
            token = r.nextPageToken ?? undefined;
          } while (token && got < f.limit);
        }
      }
      await db.campaigns.update(id, { status: "DONE", found });
      setProgress(`Готово. Подходит под фильтры: ${found}.`);
    } catch (e) {
      const stopped = e instanceof DOMException && e.name === "AbortError";
      const msg = stopped ? "Остановлено" : e instanceof Error ? e.message : "Ошибка поиска";
      await db.campaigns.update(id, { status: stopped ? "STOPPED" : "PAUSED", found, lastError: stopped ? "" : msg });
      setProgress(msg);
      if (!stopped) toast(msg, "err");
    } finally {
      setRunning(false);
      ctrl.current = null;
    }
  }

  async function save() {
    const r = await saveCandidates(picked, campaignId);
    const camp = campaignId ? await db.campaigns.get(campaignId) : undefined;
    if (camp) await db.campaigns.update(camp.id, { saved: camp.saved + r.created });
    await log("SEARCH_SAVE", "Campaign", campaignId, r);
    setRows((prev) => prev.map((x) => (x.picked && !x.exists ? { ...x, exists: true, picked: false } : x)));
    toast(`Сохранено: ${r.created}. Пропущено дублей: ${r.duplicates}.`);
  }

  const toggle = (key: string) => setRows((prev) => prev.map((r) => (r.dedupKey === key && !r.exists ? { ...r, picked: !r.picked } : r)));

  return (
    <div>
      <Header title="Поиск компаний" sub="Реальные компании из открытых данных. Сначала показываются те, у кого нет сайта, а уже сохранённые помечены и не дублируются." />

      <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
        <Card className="h-fit p-5">
          <div className="space-y-4">
            <div>
              <span className="label">Категории</span>
              <div className="flex flex-wrap gap-2">
                {CATS.map((c) => (
                  <button key={c} type="button" onClick={() => setCats((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c]))}
                    className={`rounded-2xl border px-3 py-2 text-xs font-semibold transition ${cats.includes(c) ? "border-tiffany/60 bg-tiffany/15 text-tiffany" : "border-white/10 text-white/60 hover:border-white/25"}`}>
                    {CATEGORY_LABEL[c]}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><label className="label" htmlFor="city">Город</label><input id="city" className="input" placeholder="Например, Якутск" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></div>
              <div><label className="label" htmlFor="country">Страна</label><input id="country" className="input" value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} /></div>
              <div><label className="label" htmlFor="region">Регион</label><input id="region" className="input" value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })} /></div>
              <div><label className="label" htmlFor="limit">Лимит на категорию</label><input id="limit" type="number" min={10} max={1000} className="input" value={f.limit} onChange={(e) => setF({ ...f, limit: Math.max(10, Math.min(1000, Number(e.target.value) || 10)) })} /></div>
              <div><label className="label" htmlFor="site">Сайт</label>
                <select id="site" className="input" value={f.siteFilter} onChange={(e) => setF({ ...f, siteFilter: e.target.value as "any" })}>
                  <option value="any">Любой</option><option value="none">Только без сайта</option><option value="has">Только с сайтом</option>
                </select></div>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.requirePhone} onChange={(e) => setF({ ...f, requirePhone: e.target.checked })} /> Только с публичным контактом</label>
            <div>
              <span className="label">Источник</span>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setF({ ...f, source: "osm" })} className={`rounded-2xl border px-3 py-2.5 text-left text-xs ${f.source === "osm" ? "border-tiffany/60 bg-tiffany/10" : "border-white/10"}`}>
                  <div className="font-bold">OpenStreetMap</div><div className="text-white/45">бесплатно, без ключа</div></button>
                <button type="button" disabled={!status?.places} onClick={() => setF({ ...f, source: "google" })} className={`rounded-2xl border px-3 py-2.5 text-left text-xs disabled:opacity-40 ${f.source === "google" ? "border-tiffany/60 bg-tiffany/10" : "border-white/10"}`}>
                  <div className="font-bold">Google Places</div><div className="text-white/45">{status?.places ? "подключён" : "требуется подключение"}</div></button>
              </div>
            </div>
            <div><label className="label" htmlFor="cname">Название кампании</label><input id="cname" className="input" placeholder="Создастся автоматически" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
            {running ? (
              <button className="btn-danger w-full" onClick={async () => { ctrl.current?.abort(); if (campaignId) await db.campaigns.update(campaignId, { status: "STOPPED" }); }}><Square size={16} /> Остановить</button>
            ) : (
              <button className="btn-primary w-full" onClick={run}><Play size={16} /> Найти компании</button>
            )}
            <p className="text-[11px] leading-relaxed text-white/35">Данные: © участники OpenStreetMap, лицензия ODbL. Не все компании отмечены на карте, поэтому дополняйте базу импортом.</p>
          </div>
        </Card>

        <div className="min-w-0">
          <Card className="mb-3 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex items-center gap-2 text-sm">
              {running && <Loader2 size={16} className="animate-spin text-tiffany" />}
              <span className="text-white/70">{progress || "Задайте параметры и запустите поиск"}</span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/50">
              <span>найдено {stats.total}</span><span>· без сайта {stats.noSite}</span><span>· уже в базе {stats.exists}</span>
              <button className="btn-primary btn-sm" disabled={picked.length === 0 || running} onClick={save}><Save size={14} /> Сохранить {picked.length}</button>
            </div>
          </Card>
          <div className="grid gap-2 md:grid-cols-2">
            {rows.map((r) => (
              <button key={r.dedupKey} type="button" onClick={() => toggle(r.dedupKey)} disabled={r.exists}
                className={`glass glass-hover flex items-start gap-3 p-3 text-left transition ${r.exists ? "opacity-45" : r.picked ? "border-tiffany/40" : "opacity-70"}`}>
                <span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border ${r.picked && !r.exists ? "border-tiffany bg-tiffany text-ink" : "border-white/25"}`}>{r.picked && !r.exists && <Check size={13} strokeWidth={3} />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{r.name}</span>
                  <span className="block truncate text-xs text-white/45">{r.address || r.city}{r.exists ? " · уже в базе" : ""}</span>
                  <span className="mt-1.5 flex flex-wrap gap-1.5">
                    {r.website ? <span className="pill border-white/15 text-white/55"><Globe size={11} /> есть сайт</span> : <span className="pill border-tiffany/50 bg-tiffany/10 text-tiffany">нет сайта</span>}
                    {r.phone && <span className="pill border-white/15 text-white/55"><Phone size={11} /> телефон</span>}
                    <span className="pill border-white/10 text-white/40">{CATEGORY_LABEL[r.category]}</span>
                  </span>
                </span>
              </button>
            ))}
          </div>
          {!running && rows.length === 0 && progress.startsWith("Готово") && <p className="muted mt-4">Под фильтры ничего не подошло. Попробуйте снять «Только с публичным контактом» или выбрать другую категорию.</p>}
        </div>
      </div>
    </div>
  );
}
