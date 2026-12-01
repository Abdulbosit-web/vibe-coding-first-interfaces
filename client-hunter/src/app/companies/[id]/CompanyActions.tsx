"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Lang } from "@/lib/messages";

type Props = {
  id: string;
  hasWebsite: boolean;
  drafts: Record<Lang, string>;
  stage: string;
  consent: boolean;
  doNotContact: boolean;
  comments: string;
  stages: [string, string][];
  nextAction: string;
  nextAt: string;
  converted: boolean;
};

const LANG_LABEL: Record<Lang, string> = { ru: "Русский", en: "English", de: "Deutsch", uz: "O'zbekcha" };

async function api(url: string, method: string, body?: unknown) {
  const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error ?? "Ошибка");
  return j;
}

export function CompanyActions(p: Props) {
  const router = useRouter();
  const [lang, setLang] = useState<Lang>("ru");
  const [text, setText] = useState(p.drafts.ru);
  const [channel, setChannel] = useState("WHATSAPP");
  const [reply, setReply] = useState("");
  const [comments, setComments] = useState(p.comments);
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");

  async function run(label: string, fn: () => Promise<unknown>, ok: string) {
    setBusy(label);
    setMsg("");
    try {
      await fn();
      setMsg(ok);
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Ошибка");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="glass space-y-3 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-medium">Сообщение</h2>
          <select className="input w-auto" value={lang} onChange={(e) => { const l = e.target.value as Lang; setLang(l); setText(p.drafts[l]); }}>
            {(Object.keys(LANG_LABEL) as Lang[]).map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}
          </select>
        </div>
        <textarea className="input min-h-32" value={text} onChange={(e) => setText(e.target.value)} />
        <p className="text-xs text-white/40">Текст собран по реальным данным о компании. Отправляйте его вручную в WhatsApp, Telegram или по почте, а затем отметьте здесь.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn-ghost" onClick={() => navigator.clipboard.writeText(text).then(() => setMsg("Скопировано"))}>Копировать</button>
          <select className="input w-auto" value={channel} onChange={(e) => setChannel(e.target.value)}>
            <option value="WHATSAPP">WhatsApp</option><option value="TELEGRAM">Telegram</option><option value="EMAIL">Email</option><option value="MANUAL">Другое</option>
          </select>
          <button className="btn-primary" disabled={!!busy || !text.trim()} onClick={() => run("sent", () => api(`/api/companies/${p.id}/messages`, "POST", { direction: "OUT", body: text, channel, language: lang }), "Отправка отмечена")}>
            {busy === "sent" ? "Сохраняем…" : "Я отправил(а)"}
          </button>
        </div>
      </div>

      <div className="glass space-y-3 p-5">
        <h2 className="font-medium">Ответ клиента</h2>
        <textarea className="input min-h-20" placeholder="Вставьте текст ответа. Классификация правилами: интерес, вопрос, позже, отказ, отписка." value={reply} onChange={(e) => setReply(e.target.value)} />
        <button className="btn-primary" disabled={!!busy || !reply.trim()} onClick={() => run("reply", async () => { await api(`/api/companies/${p.id}/messages`, "POST", { direction: "IN", body: reply, channel }); setReply(""); }, "Ответ сохранён, статус пересчитан")}>
          Сохранить ответ
        </button>
        <p className="text-xs text-white/40">После ответа автоматические повторные обращения останавливаются.</p>
      </div>

      <div className="glass grid gap-4 p-5 md:grid-cols-2">
        <div className="space-y-2">
          <h2 className="font-medium">Этап и заказ</h2>
          <select className="input" value={p.stage} onChange={(e) => run("stage", () => api(`/api/companies/${p.id}`, "PATCH", { stage: e.target.value }), "Этап обновлён")}>
            {p.stages.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <button className="btn-ghost w-full" disabled={!!busy || p.converted} onClick={() => run("conv", () => api(`/api/companies/${p.id}`, "PATCH", { converted: true }), "Отмечено как заказчик")}>
            {p.converted ? "Уже заказчик" : "Отметить заказ (CONVERTED)"}
          </button>
        </div>
        <div className="space-y-2">
          <h2 className="font-medium">Согласие и контакты</h2>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.consent} onChange={(e) => run("consent", () => api(`/api/companies/${p.id}`, "PATCH", { consentToContact: e.target.checked }), "Сохранено")} /> Разрешено писать повторно</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.doNotContact} onChange={(e) => run("dnc", () => api(`/api/companies/${p.id}`, "PATCH", { doNotContact: e.target.checked }), "Сохранено")} /> Больше не писать</label>
        </div>
      </div>

      <div className="glass space-y-3 p-5">
        <h2 className="font-medium">Следующее действие</h2>
        <p className="text-sm text-white/70">{p.nextAction || "—"}{p.nextAt ? ` · ${p.nextAt}` : ""}</p>
        <textarea className="input min-h-16" placeholder="Комментарии" value={comments} onChange={(e) => setComments(e.target.value)} />
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" disabled={!!busy} onClick={() => run("cm", () => api(`/api/companies/${p.id}`, "PATCH", { comments }), "Комментарий сохранён")}>Сохранить комментарий</button>
          <button className="btn-ghost" disabled={!!busy || !p.hasWebsite} onClick={() => run("an", () => api(`/api/companies/${p.id}/analyze`, "POST"), "Сайт проверен")}>
            {p.hasWebsite ? "Проверить сайт" : "Сайта нет: проверка не нужна"}
          </button>
        </div>
      </div>
      {msg && <p className="text-sm text-tiffany">{msg}</p>}
    </div>
  );
}
