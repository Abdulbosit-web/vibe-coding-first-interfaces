import Link from "next/link";
import { db } from "@/lib/db";
import { STATUS_LABEL, STAGE_LABEL, type LeadStatus, type Stage } from "@/lib/types";
import { BatchAnalyze } from "./BatchAnalyze";

export const dynamic = "force-dynamic";

const STATUS_COLOR: Record<LeadStatus, string> = {
  HOT: "border-orange-400/50 text-orange-300", WARM: "border-yellow-300/50 text-yellow-200",
  COLD: "border-sky-300/40 text-sky-200", NO_RESPONSE: "border-white/20 text-white/60",
  DECLINED: "border-red-400/40 text-red-300", CONVERTED: "border-tiffany text-tiffany",
};

type SP = { q?: string; city?: string; category?: string; status?: string; stage?: string; site?: string; min?: string };

export default async function CompaniesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const where: Record<string, unknown> = {};
  if (sp.q) where.OR = [{ name: { contains: sp.q, mode: "insensitive" } }, { phone: { contains: sp.q } }];
  if (sp.city) where.city = { contains: sp.city, mode: "insensitive" };
  if (sp.category) where.category = sp.category;
  if (sp.status) where.status = sp.status;
  if (sp.stage) where.stage = sp.stage;
  if (sp.site === "none") where.website = "";
  if (sp.site === "has") where.website = { not: "" };
  if (sp.min) where.score = { gte: Number(sp.min) || 0 };
  const list = await db.company.findMany({ where, orderBy: [{ score: "desc" }, { createdAt: "desc" }], take: 500 });
  const total = await db.company.count();
  const cities = await db.company.findMany({ distinct: ["city"], select: { city: true }, where: { city: { not: "" } } });

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Компании</h1>
          <p className="text-sm text-white/50">{list.length} из {total}. Сортировка по рейтингу.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <BatchAnalyze />
          <a className="btn-ghost" href="/api/export?format=csv">CSV</a>
          <a className="btn-ghost" href="/api/export?format=xlsx">Excel</a>
        </div>
      </header>

      <form className="glass grid grid-cols-2 gap-2 p-3 md:grid-cols-6">
        <input className="input col-span-2 md:col-span-2" name="q" placeholder="Поиск по названию или телефону" defaultValue={sp.q ?? ""} />
        <select className="input" name="city" defaultValue={sp.city ?? ""}>
          <option value="">Все города</option>
          {cities.map((c) => <option key={c.city} value={c.city}>{c.city}</option>)}
        </select>
        <select className="input" name="category" defaultValue={sp.category ?? ""}>
          <option value="">Все категории</option>
          {["RESTAURANT", "BEAUTY", "SHOP", "SERVICE", "OTHER"].map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="input" name="status" defaultValue={sp.status ?? ""}>
          <option value="">Все статусы</option>
          {(Object.keys(STATUS_LABEL) as LeadStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <select className="input" name="site" defaultValue={sp.site ?? ""}>
          <option value="">Сайт: любой</option>
          <option value="none">Без сайта</option>
          <option value="has">Есть сайт</option>
        </select>
        <button className="btn-primary">Показать</button>
      </form>

      <div className="glass overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-white/45">
            <tr className="border-b border-white/10">
              <th className="p-3">Рейтинг</th><th className="p-3">Компания</th><th className="p-3">Город</th>
              <th className="p-3">Категория</th><th className="p-3">Статус</th><th className="p-3">Этап</th><th className="p-3">Следующее действие</th>
            </tr>
          </thead>
          <tbody>
            {list.map((c) => (
              <tr key={c.id} className="border-b border-white/5 transition hover:bg-white/[.03]">
                <td className="p-3 font-semibold text-tiffany">{c.score}</td>
                <td className="p-3"><Link className="hover:text-tiffany" href={`/companies/${c.id}`}>{c.name}</Link>
                  <div className="text-xs text-white/40">{c.website || c.instagram || c.phone || "контактов нет"}</div></td>
                <td className="p-3 text-white/70">{c.city || "—"}</td>
                <td className="p-3 text-white/70">{c.category}</td>
                <td className="p-3"><span className={`pill ${STATUS_COLOR[c.status as LeadStatus]}`}>{c.status}</span></td>
                <td className="p-3 text-white/70">{STAGE_LABEL[c.stage as Stage]}</td>
                <td className="p-3 text-xs text-white/50">{c.nextAction || "—"}</td>
              </tr>
            ))}
            {list.length === 0 && <tr><td className="p-6 text-center text-white/50" colSpan={7}>Ничего не найдено. Проверьте фильтры или импортируйте файл.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
