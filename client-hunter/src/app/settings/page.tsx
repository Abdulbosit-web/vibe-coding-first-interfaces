import { db } from "@/lib/db";
import { StopAll, Logout } from "./Controls";

export const dynamic = "force-dynamic";

type Row = { name: string; state: "ok" | "need" | "off"; text: string };

export default async function Settings() {
  const logs = await db.activityLog.findMany({ orderBy: { createdAt: "desc" }, take: 20 });
  const rows: Row[] = [
    { name: "Импорт CSV / Excel", state: "ok", text: "Работает" },
    { name: "Проверка сайтов компаний", state: "ok", text: "Один запрос к сайту из импорта; без обхода защит и CAPTCHA" },
    { name: "Google Places API", state: process.env.GOOGLE_PLACES_API_KEY ? "off" : "need", text: process.env.GOOGLE_PLACES_API_KEY ? "Ключ задан, но поиск по Places ещё не реализован в MVP" : "Требуется подключение: нужен ключ Google и биллинг. Сейчас поиск через импорт" },
    { name: "AI-классификация и тексты", state: process.env.AI_API_KEY ? "off" : "need", text: process.env.AI_API_KEY ? "Ключ задан, подключение модуля ещё не выполнено" : "Требуется подключение: ответы классифицируются правилами (RU/EN/DE/UZ)" },
    { name: "Отправка в WhatsApp / Telegram / Email", state: "need", text: "Требуется подключение официальных API. Сейчас отправка вручную, с отметкой в карточке" },
    { name: "Автоматические повторные обращения", state: "off", text: "Выключено. План follow-up показывается, отправка только вручную" },
  ];
  const badge = { ok: "border-tiffany text-tiffany", need: "border-yellow-300/50 text-yellow-200", off: "border-white/20 text-white/50" } as const;
  const label = { ok: "работает", need: "требуется подключение", off: "выключено" } as const;

  return (
    <div className="space-y-4">
      <header><h1 className="text-2xl font-semibold">Настройки</h1><p className="text-sm text-white/50">Честный статус каждой интеграции. Ключи хранятся только в .env на сервере.</p></header>
      <div className="glass divide-y divide-white/5">
        {rows.map((r) => (
          <div key={r.name} className="flex flex-col gap-1 p-4 md:flex-row md:items-center md:justify-between">
            <div><div className="font-medium">{r.name}</div><div className="text-xs text-white/50">{r.text}</div></div>
            <span className={`pill ${badge[r.state]} w-fit`}>{label[r.state]}</span>
          </div>
        ))}
      </div>
      <div className="glass flex flex-wrap items-center gap-3 p-4">
        <StopAll />
        <a className="btn-ghost" href="/api/export?format=xlsx">Экспорт Excel</a>
        <a className="btn-ghost" href="/api/export?format=csv">Экспорт CSV</a>
        <Logout />
      </div>
      <div className="glass p-4">
        <h2 className="mb-2 font-medium">Журнал действий</h2>
        <ul className="space-y-1 text-xs text-white/60">
          {logs.map((l) => <li key={l.id}>{l.createdAt.toLocaleString("ru-RU")} · {l.action} · {l.entity}</li>)}
          {logs.length === 0 && <li>Пока пусто</li>}
        </ul>
      </div>
    </div>
  );
}
