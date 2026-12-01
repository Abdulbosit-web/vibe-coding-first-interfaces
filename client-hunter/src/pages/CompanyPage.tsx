import { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeft, Copy, Globe, Instagram, Loader2, Mail, MessageCircle, Phone, ScanSearch, Send, Sparkles, Trash2, Wand2 } from "lucide-react";
import { db } from "../lib/db";
import { addMessage, deleteCompany, getSetting, markConverted, setAnalysis, updateCompany } from "../lib/store";
import { aiClassify, aiDraft, checkSite, serverStatus, type ServerStatus } from "../lib/api";
import { noWebsiteAnalysis } from "../lib/analyze";
import { buildMessage, observation, LANGS, type Lang } from "../lib/messages";
import { classifyReply } from "../lib/replies";
import { scoreLead } from "../lib/scoring";
import { emailLink, instagramLink, telegramLink, whatsappLink } from "../lib/send";
import { CATEGORY_LABEL, INTENT_LABEL, ISSUE_TEXT, fmtDate } from "../lib/labels";
import { STAGES, STAGE_LABEL, STATUS_LABEL, type Intent } from "../lib/types";
import { Card, Score, StatusPill, useToast } from "../components/ui";
import { go } from "../lib/nav";

const LANG_LABEL: Record<Lang, string> = { ru: "Русский", en: "English", de: "Deutsch", uz: "O'zbekcha" };
const INTENTS: Intent[] = ["INTERESTED", "QUESTION", "LATER", "DECLINE", "UNSUBSCRIBE", "OTHER"];

export default function CompanyPage({ id }: { id: string }) {
  const toast = useToast();
  const c = useLiveQuery(() => db.companies.get(id), [id]);
  const msgs = useLiveQuery(() => db.messages.where("companyId").equals(id).sortBy("createdAt"), [id]);
  const [status, setStatus] = useState<ServerStatus | null>(null);
  const [lang, setLang] = useState<Lang>("ru");
  const [text, setText] = useState("");
  const [sender, setSender] = useState("");
  const [tz, setTz] = useState<string | undefined>();
  const [channel, setChannel] = useState("WHATSAPP");
  const [reply, setReply] = useState("");
  const [intent, setIntent] = useState<Intent | "">("");
  const [ai, setAi] = useState<{ summary: string; suggestedReply: string; dealLikelihood: string } | null>(null);
  const [busy, setBusy] = useState("");
  const [comments, setComments] = useState("");

  useEffect(() => { serverStatus().then(setStatus); getSetting("senderName").then(setSender); getSetting("timezone", "Asia/Yakutsk").then(setTz); }, []);
  useEffect(() => {
    if (!c) return;
    setText(buildMessage({ name: c.name, category: c.category, observation: observation(c.analysis, c.instagram, lang), lang, sender }));
  }, [c?.id, c?.analyzedAt, lang, sender]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (c) setComments(c.comments); }, [c?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const breakdown = useMemo(() => {
    if (!c || !msgs) return null;
    return scoreLead({
      analysis: c.analysis, phone: c.phone, email: c.email, telegram: c.telegram, whatsapp: c.whatsapp, instagram: c.instagram,
      intents: msgs.filter((m) => m.direction === "IN" && m.intent).map((m) => m.intent!),
      sentCount: msgs.filter((m) => m.direction === "OUT").length, daysSinceLastSent: null, doNotContact: c.doNotContact, converted: c.status === "CONVERTED",
    }).breakdown;
  }, [c, msgs]);

  if (c === undefined || msgs === undefined) return null;
  if (c === null || !c) return <Card className="p-6">Компания не найдена. <a className="text-tiffany underline" href="#/companies">К списку</a></Card>;

  const ruleIntent = reply.trim() ? classifyReply(reply) : null;
  const finalIntent = (intent || ruleIntent || "OTHER") as Intent;
  const wa = whatsappLink(c.whatsapp || c.phone, text);
  const tg = telegramLink(c.telegram);
  const em = emailLink(c.email, "Сайт для " + c.name, text);
  const ig = instagramLink(c.instagram);
  const blocked = c.doNotContact;

  async function run(label: string, fn: () => Promise<unknown>, ok?: string) {
    setBusy(label);
    try { await fn(); if (ok) toast(ok); } catch (e) { toast(e instanceof Error ? e.message : "Ошибка", "err"); } finally { setBusy(""); }
  }
  const copy = async () => { await navigator.clipboard.writeText(text).catch(() => undefined); toast("Текст скопирован"); };
  const open = (url: string | null, ch: string) => { if (!url) return; setChannel(ch); window.open(url, "_blank", "noopener"); };

  return (
    <div>
      <button onClick={() => history.length > 1 ? history.back() : go("companies")} className="mb-3 inline-flex items-center gap-1.5 text-sm text-white/50 hover:text-tiffany"><ArrowLeft size={16} /> Назад</button>

      <div className="grid gap-5 xl:grid-cols-[1.15fr_1fr]">
        <div className="space-y-5">
          <Card className="p-5 md:p-6">
            <div className="flex items-start gap-4">
              <Score v={c.score} />
              <div className="min-w-0 flex-1">
                <div className="text-xs text-white/45">{CATEGORY_LABEL[c.category] ?? c.category} · {c.city || "город не указан"} · источник {c.source}</div>
                <h1 className="mt-1 text-2xl font-extrabold tracking-tight">{c.name}</h1>
                <div className="mt-2 flex flex-wrap gap-2"><StatusPill s={c.status} /><span className="pill border-white/15 text-white/70">{STAGE_LABEL[c.stage]}</span>{c.excluded && <span className="pill border-white/20 text-white/50">исключена</span>}{c.aiLikelihood && <span className="pill border-white/15 text-white/60">AI: шанс {c.aiLikelihood === "high" ? "высокий" : c.aiLikelihood === "medium" ? "средний" : "низкий"}</span>}</div>
              </div>
            </div>
            <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
              {c.phone && <a className="btn-ghost justify-start" href={`tel:+${c.phone}`}><Phone size={16} /> +{c.phone}</a>}
              {c.website && <a className="btn-ghost justify-start truncate" href={c.website} target="_blank" rel="noopener noreferrer"><Globe size={16} /> <span className="truncate">{c.website.replace(/^https?:\/\//, "")}</span></a>}
              {ig && <a className="btn-ghost justify-start" href={ig} target="_blank" rel="noopener noreferrer"><Instagram size={16} /> {c.instagram}</a>}
              {c.email && <a className="btn-ghost justify-start" href={`mailto:${c.email}`}><Mail size={16} /> {c.email}</a>}
              {c.address && <div className="px-1 text-xs text-white/45 sm:col-span-2">{c.address}</div>}
            </div>
            <div className="mt-4 rounded-2xl border border-tiffany/20 bg-tiffany/[.06] p-3 text-sm"><span className="text-white/50">Предложить: </span>{c.suggestedService}</div>
          </Card>

          <Card className="p-5 md:p-6">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-bold">Анализ сайта</h2>
              <button className="btn-ghost btn-sm" disabled={!!busy} onClick={() => run("an", async () => setAnalysis(c.id, c.website ? await checkSite(c.website, c.instagram) : noWebsiteAnalysis(c.instagram)), "Анализ обновлён")}>
                {busy === "an" ? <Loader2 size={14} className="animate-spin" /> : <ScanSearch size={14} />} {c.analysis ? "Проверить снова" : "Проверить"}
              </button>
            </div>
            {c.analysis ? (
              <>
                <p className="text-xs text-white/45">Проверено {fmtDate(c.analyzedAt, tz)}{c.website ? ` · современность ${c.analysis.modernity}/100` : ""}</p>
                {c.analysis.issues.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">{c.analysis.issues.map((i) => <span key={i} className="pill border-rose-300/30 bg-rose-400/5 text-rose-100">{ISSUE_TEXT[i] ?? i}</span>)}</div>
                ) : <p className="mt-2 text-sm text-tiffany">Существенных проблем не найдено.</p>}
              </>
            ) : <p className="muted">Ещё не проверено.</p>}
            {breakdown && (
              <div className="mt-5 grid grid-cols-5 gap-2 text-center text-[10px] text-white/45">
                {([["Потребность", breakdown.need, 35], ["Проблемы", breakdown.problems, 15], ["Актуальность", breakdown.actuality, 10], ["Канал", breakdown.channel, 15], ["Интерес", breakdown.interest, 25]] as const).map(([l, v, m]) => (
                  <div key={l}><div className="mx-auto mb-1 h-16 w-2.5 overflow-hidden rounded-full bg-white/10"><div className="w-full rounded-full bg-gradient-to-t from-tiffanyDeep to-tiffany" style={{ height: `${(v / m) * 100}%`, marginTop: `${100 - (v / m) * 100}%` }} /></div>{l}<div className="font-bold text-white/70">{v}/{m}</div></div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 md:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">Сообщение</h2>
              <div className="flex gap-2">
                <select aria-label="Язык" className="input w-auto" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>{LANGS.map((l) => <option key={l} value={l}>{LANG_LABEL[l]}</option>)}</select>
                <button className="btn-ghost" disabled={!status?.ai || !!busy || blocked} title={status?.ai ? "" : "Требуется подключение AI в настройках Vercel"}
                  onClick={() => run("draft", async () => {
                    const r = await aiDraft({ lang, sender, business: { name: c.name, category: c.category, city: c.city, service: c.suggestedService, issues: c.analysis?.issues ?? [], hasWebsite: Boolean(c.website), instagram: c.instagram } });
                    setText(r.message); toast(r.why);
                  })}>{busy === "draft" ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />} AI</button>
              </div>
            </div>
            {blocked && <p className="mb-3 rounded-2xl border border-rose-400/30 bg-rose-500/10 p-3 text-sm text-rose-100">Компания просила не писать или отмечена «Больше не писать». Отправка отключена.</p>}
            <textarea className="input min-h-36 leading-relaxed" value={text} onChange={(e) => setText(e.target.value)} disabled={blocked} />
            <p className="mt-2 text-[11px] text-white/35">Шаблон собран из реального анализа компании. Кнопки открывают приложение с готовым текстом, отправляете вы сами.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn-primary" disabled={!wa || blocked} onClick={() => open(wa, "WHATSAPP")}><MessageCircle size={16} /> WhatsApp</button>
              <button className="btn-ghost" disabled={!tg || blocked} onClick={async () => { await copy(); open(tg, "TELEGRAM"); }}><Send size={16} /> Telegram</button>
              <button className="btn-ghost" disabled={!em || blocked} onClick={() => open(em, "EMAIL")}><Mail size={16} /> Почта</button>
              <button className="btn-ghost" disabled={!ig || blocked} onClick={async () => { await copy(); open(ig, "INSTAGRAM"); }}><Instagram size={16} /> Instagram</button>
              <button className="btn-ghost" onClick={copy}><Copy size={16} /> Копировать</button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[.06] pt-4">
              <select aria-label="Канал" className="input w-auto" value={channel} onChange={(e) => setChannel(e.target.value)}>
                {["WHATSAPP", "TELEGRAM", "EMAIL", "INSTAGRAM", "PHONE", "OTHER"].map((x) => <option key={x}>{x}</option>)}
              </select>
              <button className="btn-primary" disabled={!!busy || !text.trim() || blocked} onClick={() => run("out", () => addMessage(c.id, { direction: "OUT", body: text.trim(), channel, language: lang }), "Отправка отмечена")}>Отметить как отправлено</button>
            </div>
          </Card>

          <Card className="p-5 md:p-6">
            <h2 className="mb-3 font-bold">Ответ клиента</h2>
            <textarea className="input min-h-24" placeholder="Вставьте ответ клиента" value={reply} onChange={(e) => { setReply(e.target.value); setAi(null); setIntent(""); }} />
            {reply.trim() && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                <span className="text-white/50">Определено:</span>
                <select aria-label="Тип ответа" className="input w-auto" value={intent || ruleIntent || "OTHER"} onChange={(e) => setIntent(e.target.value as Intent)}>
                  {INTENTS.map((i) => <option key={i} value={i}>{INTENT_LABEL[i]}</option>)}
                </select>
                <button className="btn-ghost" disabled={!status?.ai || !!busy} title={status?.ai ? "" : "Требуется подключение AI"}
                  onClick={() => run("cls", async () => {
                    const price = await getSetting("priceList");
                    const r = await aiClassify({ lang, reply, lastMessage: msgs.filter((m) => m.direction === "OUT").at(-1)?.body ?? "", price });
                    setIntent(r.intent); setAi(r);
                    await updateCompany(c.id, { aiLikelihood: r.dealLikelihood });
                  })}>{busy === "cls" ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />} Разобрать с AI</button>
              </div>
            )}
            {ai && (
              <div className="mt-3 space-y-2 rounded-2xl border border-tiffany/20 bg-tiffany/[.05] p-3 text-sm">
                <div>{ai.summary}</div>
                {ai.suggestedReply && <div className="rounded-xl bg-black/25 p-3 text-white/85">{ai.suggestedReply}</div>}
                {ai.suggestedReply && <button className="btn-ghost btn-sm" onClick={() => { setText(ai.suggestedReply); toast("Ответ перенесён в поле сообщения"); }}>Использовать как ответ</button>}
                <div className="text-[11px] text-white/40">Оценка шанса сделки — мнение AI по одному ответу, не статистика.</div>
              </div>
            )}
            <button className="btn-primary mt-3" disabled={!!busy || !reply.trim()} onClick={() => run("in", async () => { await addMessage(c.id, { direction: "IN", body: reply.trim(), channel, language: lang, intent: finalIntent }); setReply(""); setAi(null); setIntent(""); }, "Ответ сохранён, повторные обращения остановлены")}>Сохранить ответ</button>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5 md:p-6">
            <h2 className="mb-3 font-bold">Сделка</h2>
            <div className="grid gap-3">
              <div><label className="label" htmlFor="stage">Этап</label>
                <select id="stage" className="input" value={c.stage} onChange={(e) => run("st", () => updateCompany(c.id, { stage: e.target.value as typeof c.stage }))}>{STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}</select></div>
              <div className="rounded-2xl bg-black/20 p-3 text-sm"><div className="text-white/45">Следующее действие</div><div className="mt-1 font-semibold">{c.nextAction || "—"}</div>{c.nextActionAt && <div className="text-xs text-white/45">{fmtDate(c.nextActionAt, tz)}</div>}</div>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.consentToContact} onChange={(e) => run("cons", () => updateCompany(c.id, { consentToContact: e.target.checked }))} /> Разрешено писать повторно</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.doNotContact} onChange={(e) => run("dnc", () => updateCompany(c.id, { doNotContact: e.target.checked }))} /> Больше не писать</label>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={c.excluded} onChange={(e) => run("exc", () => updateCompany(c.id, { excluded: e.target.checked }))} /> Исключить (не подходит)</label>
              <button className="btn-ghost" disabled={c.status === "CONVERTED"} onClick={() => run("conv", () => markConverted(c.id), "Отмечено: заказчик")}>{c.status === "CONVERTED" ? "Заказчик" : "Отметить заказ (CONVERTED)"}</button>
              <p className="text-[11px] text-white/40">{STATUS_LABEL[c.status]}. Отсутствие ответа — это не отказ.</p>
            </div>
          </Card>

          <Card className="p-5 md:p-6">
            <h2 className="mb-3 font-bold">Комментарии</h2>
            <textarea className="input min-h-20" value={comments} onChange={(e) => setComments(e.target.value)} />
            <button className="btn-ghost btn-sm mt-2" disabled={comments === c.comments} onClick={() => run("cm", () => updateCompany(c.id, { comments }), "Сохранено")}>Сохранить</button>
          </Card>

          <Card className="p-5 md:p-6">
            <h2 className="mb-3 font-bold">История общения</h2>
            {msgs.length === 0 && <p className="muted">Сообщений пока нет.</p>}
            <ol className="relative space-y-3 border-l border-white/10 pl-4">
              {msgs.map((m) => (
                <li key={m.id} className="relative">
                  <span className={`absolute -left-[21px] top-3 h-2.5 w-2.5 rounded-full ${m.direction === "OUT" ? "bg-tiffanyDeep" : "bg-[#f5c38a]"}`} />
                  <div className={`rounded-2xl border p-3 text-sm ${m.direction === "OUT" ? "border-tiffany/15 bg-tiffany/[.05]" : "border-white/10 bg-white/[.04]"}`}>
                    <div className="mb-1 flex justify-between gap-2 text-[11px] text-white/45"><span>{m.direction === "OUT" ? `Вы · ${m.channel}` : `Клиент · ${INTENT_LABEL[m.intent ?? "OTHER"]}`}</span><span>{fmtDate(m.createdAt, tz)}</span></div>
                    <p className="whitespace-pre-wrap">{m.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>

          <button className="btn-danger w-full" onClick={() => { if (confirm(`Удалить «${c.name}» и всю историю?`)) run("del", async () => { await deleteCompany(c.id); go("companies"); }, "Удалено"); }}><Trash2 size={16} /> Удалить компанию</button>
        </div>
      </div>
    </div>
  );
}
