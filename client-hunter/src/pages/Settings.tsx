import { useEffect, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { CheckCircle2, CircleDashed, Download, KeyRound, Upload, XCircle, Square, Trash2 } from "lucide-react";
import { db } from "../lib/db";
import { backup, exportRows, getSetting, loadAll, restore, setSetting, stopAllCampaigns } from "../lib/store";
import { serverStatus, type ServerStatus } from "../lib/api";
import { exportCsv, exportJson, exportXlsx } from "../lib/exporter";
import { Card, Header, useToast } from "../components/ui";

function Row({ ok, name, text }: { ok: boolean | null; name: string; text: string }) {
  return (
    <div className="flex items-start gap-3 py-3">
      {ok === null ? <CircleDashed size={18} className="mt-0.5 shrink-0 text-white/35" /> : ok ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-tiffany" /> : <XCircle size={18} className="mt-0.5 shrink-0 text-amber-200" />}
      <div><div className="text-sm font-semibold">{name}</div><div className="text-xs text-white/50">{text}</div></div>
    </div>
  );
}

export default function Settings() {
  const toast = useToast();
  const [st, setSt] = useState<ServerStatus | null>(null);
  const [s, setS] = useState({ appKey: "", senderName: "", timezone: "Asia/Yakutsk", priceList: "" });
  const [loaded, setLoaded] = useState(false);
  const logs = useLiveQuery(() => db.logs.orderBy("createdAt").reverse().limit(30).toArray(), []);

  useEffect(() => {
    serverStatus().then(setSt);
    // форма включается только после загрузки, иначе загрузка затрёт то, что успели ввести
    (async () => { setS({ appKey: await getSetting("appKey"), senderName: await getSetting("senderName"), timezone: await getSetting("timezone", "Asia/Yakutsk"), priceList: await getSetting("priceList") }); setLoaded(true); })();
  }, []);

  async function save() {
    for (const [k, v] of Object.entries(s)) await setSetting(k, v.trim());
    toast("Настройки сохранены");
  }

  return (
    <div>
      <Header title="Настройки" sub="Честный статус каждой функции. Ключи API хранятся только на сервере Vercel и не попадают в браузер." />
      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="p-5 md:p-6">
          <h2 className="mb-1 font-bold">Подключения</h2>
          <div className="divide-y divide-white/[.06]">
            <Row ok name="База компаний и CRM" text="Работает в браузере, без сервера. Данные на этом устройстве." />
            <Row ok name="Поиск OpenStreetMap" text="Работает без ключа. Данные © участники OpenStreetMap (ODbL)." />
            <Row ok name="Импорт и экспорт CSV / Excel" text="Работает в браузере." />
            <Row ok={st ? st.server : null} name="Сервер (Vercel)" text={st?.server ? "Доступен" : "Не найден: проверка сайтов, Google и AI работают только на опубликованном сайте."} />
            <Row ok={st ? st.appKey && Boolean(s.appKey) : null} name="Ключ доступа" text={!st?.appKey ? "Требуется подключение: задайте APP_KEY в Vercel." : s.appKey ? "Указан" : "Введите тот же ключ ниже."} />
            <Row ok={st ? st.ai : null} name="AI (Claude)" text={st?.ai ? "Подключён: черновики сообщений и разбор ответов." : "Требуется подключение: ANTHROPIC_API_KEY в Vercel. Без него работают шаблоны и правила."} />
            <Row ok={st ? st.places : null} name="Google Places" text={st?.places ? "Подключён." : "Требуется подключение: GOOGLE_PLACES_API_KEY в Vercel (платно, нужен биллинг Google)."} />
            <Row ok={false} name="Автоотправка сообщений" text="Не используется: сообщения открываются в WhatsApp, Telegram или почте с готовым текстом, отправляете вы сами. Так не нарушаются правила платформ." />
          </div>
        </Card>

        <Card className="p-5 md:p-6">
          <h2 className="mb-4 font-bold">Параметры</h2>
          <fieldset disabled={!loaded} className="space-y-4">
            <div><label className="label" htmlFor="key"><KeyRound size={11} className="mr-1 inline" />Ключ доступа (APP_KEY)</label><input id="key" type="password" autoComplete="off" className="input" value={s.appKey} onChange={(e) => setS({ ...s, appKey: e.target.value })} /></div>
            <div><label className="label" htmlFor="sender">Подпись в сообщениях</label><input id="sender" className="input" placeholder="Например: Абдулбосит, веб-разработчик" value={s.senderName} onChange={(e) => setS({ ...s, senderName: e.target.value })} /></div>
            <div><label className="label" htmlFor="tz">Часовой пояс</label><input id="tz" className="input" value={s.timezone} onChange={(e) => setS({ ...s, timezone: e.target.value })} /></div>
            <div><label className="label" htmlFor="price">Ваш прайс (для ответов AI на вопрос о цене)</label><textarea id="price" className="input min-h-24" placeholder="Например: Старт — 4 900 ₽, Стандарт — 7 900 ₽…" value={s.priceList} onChange={(e) => setS({ ...s, priceList: e.target.value })} /></div>
            <button className="btn-primary" onClick={save}>Сохранить</button>
          </fieldset>
        </Card>

        <Card className="p-5 md:p-6">
          <h2 className="mb-2 font-bold">Данные</h2>
          <p className="muted mb-4">Данные хранятся только в этом браузере. Чтобы перенести их на другое устройство, сохраните копию и загрузите её там.</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" onClick={async () => exportJson(await backup(), `client-hunter-backup-${new Date().toISOString().slice(0, 10)}.json`)}><Download size={16} /> Резервная копия</button>
            <label className="btn-ghost cursor-pointer"><Upload size={16} /> Восстановить<input type="file" accept=".json" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { toast(`Восстановлено компаний: ${await restore(await f.text())}`); } catch (err) { toast(err instanceof Error ? err.message : "Ошибка", "err"); } e.target.value = ""; }} /></label>
            <button className="btn-ghost" onClick={async () => exportXlsx(exportRows(await loadAll(), await db.campaigns.toArray()))}><Download size={16} /> Excel</button>
            <button className="btn-ghost" onClick={async () => exportCsv(exportRows(await loadAll(), await db.campaigns.toArray()))}><Download size={16} /> CSV</button>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-white/[.06] pt-5">
            <button className="btn-danger" onClick={async () => toast(`Остановлено кампаний: ${await stopAllCampaigns()}`)}><Square size={16} /> Остановить все кампании</button>
            <button className="btn-danger" onClick={async () => { if (!confirm("Удалить все компании, сообщения и кампании на этом устройстве? Сначала сделайте резервную копию.")) return; await db.transaction("rw", [db.companies, db.messages, db.campaigns], async () => { await db.companies.clear(); await db.messages.clear(); await db.campaigns.clear(); }); toast("Данные удалены"); }}><Trash2 size={16} /> Удалить все данные</button>
          </div>
        </Card>

        <Card className="p-5 md:p-6">
          <h2 className="mb-3 font-bold">Журнал действий</h2>
          <ul className="max-h-80 space-y-1.5 overflow-y-auto text-xs text-white/55">
            {logs?.map((l) => <li key={l.id} className="flex gap-2"><span className="shrink-0 text-white/35">{new Date(l.createdAt).toLocaleString("ru-RU")}</span><span>{l.action}</span></li>)}
            {logs?.length === 0 && <li>Пока пусто</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
