import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { draftFor } from "@/lib/service";
import { LANGS, type Lang } from "@/lib/messages";
import { STAGE_LABEL, STAGES, STATUS_LABEL, type LeadStatus, type Stage } from "@/lib/types";
import { CompanyActions } from "./CompanyActions";
import type { SiteAnalysis } from "@/lib/analyze";

export const dynamic = "force-dynamic";

const ISSUE_TEXT: Record<string, string> = {
  NO_WEBSITE: "Сайта нет", SITE_UNAVAILABLE: "Сайт не открывается", NO_HTTPS: "Нет HTTPS",
  NO_MOBILE_VIEWPORT: "Не адаптирован под телефон", OLD_MARKUP: "Устаревшая разметка",
  NO_DESCRIPTION: "Нет описания для поиска", NO_MENU_OR_PRICES: "Цены или меню не видны",
  NO_CATALOG: "Не видно каталога", NO_ONLINE_BOOKING: "Нет онлайн-записи", NO_CONTACTS: "Контакты трудно найти",
};

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await db.company.findUnique({
    where: { id },
    include: { messages: { orderBy: { createdAt: "asc" } }, campaign: true },
  });
  if (!c) notFound();
  const analysis = (c.analysis as SiteAnalysis | null) ?? null;
  const drafts = Object.fromEntries(LANGS.map((l) => [l, draftFor(c, l as Lang)])) as Record<Lang, string>;
  const tz = process.env.TIMEZONE || "Asia/Yakutsk";
  const fmt = (d: Date) => d.toLocaleString("ru-RU", { timeZone: tz, dateStyle: "short", timeStyle: "short" });

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1.1fr]">
      <section className="space-y-4">
        <div className="glass p-5">
          <div className="text-xs text-white/50">{c.campaign?.name ?? "Без кампании"} · {c.city || "город не указан"}</div>
          <h1 className="mt-1 text-2xl font-semibold">{c.name}</h1>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <span className="pill border-tiffany/50 text-tiffany">Рейтинг {c.score}</span>
            <span className="pill border-white/20 text-white/80">{STATUS_LABEL[c.status as LeadStatus]}</span>
            <span className="pill border-white/20 text-white/80">{STAGE_LABEL[c.stage as Stage]}</span>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-white/45">Категория</dt><dd>{c.category}</dd>
            <dt className="text-white/45">Телефон</dt><dd>{c.phone || "—"}</dd>
            <dt className="text-white/45">Сайт</dt><dd className="truncate">{c.website || "—"}</dd>
            <dt className="text-white/45">Instagram</dt><dd className="truncate">{c.instagram || "—"}</dd>
            <dt className="text-white/45">Адрес</dt><dd>{c.address || "—"}</dd>
            <dt className="text-white/45">Предлагаемая услуга</dt><dd>{c.suggestedService || "определится после проверки"}</dd>
          </dl>
        </div>

        <div className="glass p-5">
          <h2 className="mb-2 font-medium">Анализ сайта</h2>
          {analysis ? (
            <>
              <p className="text-xs text-white/45">Проверено {fmt(new Date(analysis.checkedAt))} · современность {analysis.modernity}/100</p>
              {analysis.issues.length ? (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {analysis.issues.map((i) => <li key={i} className="pill border-red-400/30 text-red-200">{ISSUE_TEXT[i] ?? i}</li>)}
                </ul>
              ) : <p className="mt-2 text-sm text-tiffany">Существенных проблем не найдено.</p>}
            </>
          ) : <p className="text-sm text-white/50">Ещё не проверено. Нажмите «Проверить сайт» ниже.</p>}
          <p className="mt-3 text-xs text-white/40">Рейтинг: потребность {c.score ? "" : ""}складывается из потребности в сайте (35), проблем текущего сайта (15), актуальности (10), канала связи (15) и интереса (25). Отсутствие ответа не считается отказом.</p>
        </div>

        <CompanyActions
          id={c.id}
          hasWebsite={Boolean(c.website)}
          drafts={drafts}
          stage={c.stage}
          consent={c.consentToContact}
          doNotContact={c.doNotContact}
          comments={c.comments}
          stages={STAGES.map((s) => [s, STAGE_LABEL[s]])}
          nextAction={c.nextAction}
          nextAt={c.nextActionAt ? fmt(c.nextActionAt) : ""}
          converted={c.status === "CONVERTED"}
        />
      </section>

      <section className="glass h-fit p-5">
        <h2 className="mb-3 font-medium">История общения</h2>
        {c.messages.length === 0 && <p className="text-sm text-white/50">Сообщений пока нет.</p>}
        <ol className="space-y-3">
          {c.messages.map((m) => (
            <li key={m.id} className={`rounded-xl border p-3 text-sm ${m.direction === "OUT" ? "border-tiffany/20 bg-tiffany/5" : "border-white/10 bg-white/5"}`}>
              <div className="mb-1 flex justify-between text-[11px] text-white/45">
                <span>{m.direction === "OUT" ? `Мы · ${m.channel}` : `Клиент${m.intent ? ` · ${m.intent}` : ""}`}</span>
                <span>{fmt(m.createdAt)}</span>
              </div>
              <p className="whitespace-pre-wrap">{m.body}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
