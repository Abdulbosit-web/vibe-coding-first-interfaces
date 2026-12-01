import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "../lib/db";
import { updateCompany } from "../lib/store";
import { STAGES, STAGE_LABEL, type Stage } from "../lib/types";
import { Header, StatusPill } from "../components/ui";

export default function Kanban() {
  const list = useLiveQuery(() => db.companies.filter((c) => !c.excluded).toArray(), []);
  const [over, setOver] = useState<Stage | null>(null);
  if (!list) return null;
  const move = (id: string, stage: Stage) => updateCompany(id, { stage });

  return (
    <div>
      <Header title="Канбан" sub="Перетащите карточку на другой этап или выберите этап в списке внизу карточки." />
      <div className="-mx-3 flex snap-x gap-3 overflow-x-auto px-3 pb-6 md:mx-0 md:px-0">
        {STAGES.map((s) => {
          const items = list.filter((c) => c.stage === s).sort((a, b) => b.score - a.score);
          return (
            <section key={s} data-stage={s}
              onDragOver={(e) => { e.preventDefault(); setOver(s); }}
              onDragLeave={() => setOver(null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); const id = e.dataTransfer.getData("text/plain"); if (id) void move(id, s); }}
              className={`glass w-[272px] shrink-0 snap-start p-3 transition ${over === s ? "border-tiffany/60 bg-tiffany/[.06]" : ""}`}>
              <div className="mb-3 flex items-center justify-between px-1 text-sm"><span className="font-bold">{STAGE_LABEL[s]}</span><span className="rounded-full bg-white/10 px-2 text-xs text-white/60">{items.length}</span></div>
              <div className="space-y-2">
                {items.slice(0, 150).map((c) => (
                  <article key={c.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", c.id)}
                    className="cursor-grab rounded-2xl border border-white/[.08] bg-black/25 p-3 transition hover:-translate-y-0.5 hover:border-tiffany/40 active:cursor-grabbing">
                    <a href={`#/company/${c.id}`} className="block truncate text-sm font-semibold hover:text-tiffany">{c.name}</a>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-white/45"><span className="font-bold text-tiffany">{c.score}</span><StatusPill s={c.status} /></div>
                    <select aria-label="Этап" className="input mt-2 py-1.5 text-xs" value={c.stage} onChange={(e) => void move(c.id, e.target.value as Stage)}>
                      {STAGES.map((x) => <option key={x} value={x}>{STAGE_LABEL[x]}</option>)}
                    </select>
                  </article>
                ))}
                {items.length === 0 && <div className="rounded-2xl border border-dashed border-white/10 py-8 text-center text-xs text-white/30">пусто</div>}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
