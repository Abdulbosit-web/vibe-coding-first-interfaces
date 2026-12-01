import Link from "next/link";
import { db } from "@/lib/db";
import { STAGES, STAGE_LABEL, type Stage } from "@/lib/types";
import { StageMove } from "./StageMove";

export const dynamic = "force-dynamic";

export default async function Kanban() {
  const list = await db.company.findMany({ orderBy: { score: "desc" }, select: { id: true, name: true, stage: true, score: true, status: true, nextAction: true }, take: 500 });
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold">Канбан</h1>
        <p className="text-sm text-white/50">Перенос карточки между этапами меняет статус работы с клиентом. На телефоне прокрутите вбок.</p>
      </header>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {STAGES.map((s: Stage) => {
          const items = list.filter((c) => c.stage === s);
          return (
            <div key={s} className="glass w-64 shrink-0 p-3">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-medium">{STAGE_LABEL[s]}</span>
                <span className="text-xs text-white/45">{items.length}</span>
              </div>
              <div className="space-y-2">
                {items.map((c) => (
                  <div key={c.id} className="rounded-xl border border-white/10 bg-white/[.04] p-3 transition hover:-translate-y-0.5 hover:border-tiffany/40">
                    <Link href={`/companies/${c.id}`} className="block truncate text-sm hover:text-tiffany">{c.name}</Link>
                    <div className="mt-1 text-xs text-white/45">Рейтинг {c.score} · {c.status}</div>
                    <StageMove id={c.id} value={s} />
                  </div>
                ))}
                {items.length === 0 && <div className="py-6 text-center text-xs text-white/30">пусто</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
