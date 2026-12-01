import { db } from "@/lib/db";
import { ImportForm } from "./ImportForm";

export const dynamic = "force-dynamic";

export default async function ImportPage() {
  const campaigns = await db.campaign.findMany({ orderBy: { createdAt: "desc" }, select: { id: true, name: true } });
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
      <section className="glass p-5">
        <h1 className="text-2xl font-semibold">Импорт CSV и Excel</h1>
        <p className="mt-2 text-sm text-white/60">Первая строка — заголовки. Понимаются русские и английские названия колонок:</p>
        <p className="mt-2 rounded-xl bg-white/5 p-3 font-mono text-xs text-white/70">название; категория; город; телефон; сайт; instagram; email; адрес</p>
        <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-white/60">
          <li>Дубликаты (то же название, город и телефон или сайт) пропускаются.</li>
          <li>Строки без названия попадают в отчёт с причиной.</li>
          <li>Лимит кампании не даёт загрузить больше, чем задано.</li>
          <li>Файл не сохраняется, в базу идут только строки.</li>
          <li>Пишите только тем, кому можно писать: у компании есть флажок «Разрешено писать повторно».</li>
        </ul>
      </section>
      <section className="glass p-5">
        <ImportForm campaigns={campaigns} />
      </section>
    </div>
  );
}
