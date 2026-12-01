"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function ImportForm({ campaigns }: { campaigns: { id: string; name: string }[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<string>("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setResult("");
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/import", { method: "POST", body: fd });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setResult(`Не загружено: ${j.error ?? "ошибка"}`);
    setResult(`Добавлено: ${j.created}. Дубликатов пропущено: ${j.duplicates + j.duplicatesInFile}. Без названия: ${j.invalid}. Сверх лимита: ${j.skippedByLimit}.`);
    router.refresh();
  }
  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-3">
      <div className="col-span-2"><label className="label">Файл (.csv, .xlsx, до 10 МБ)</label>
        <input type="file" name="file" accept=".csv,.xlsx,.xls" required className="input file:mr-3 file:rounded-lg file:border-0 file:bg-tiffany/20 file:px-3 file:py-1 file:text-tiffany" /></div>
      <div className="col-span-2"><label className="label">Кампания</label>
        <select name="campaignId" className="input"><option value="">Без кампании</option>{campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
      <div><label className="label">Страна (если нет в файле)</label><input name="country" className="input" defaultValue="Россия" /></div>
      <div><label className="label">Город (если нет в файле)</label><input name="city" className="input" /></div>
      <div className="col-span-2"><label className="label">Категория по умолчанию</label>
        <select name="category" className="input" defaultValue="OTHER"><option value="OTHER">Не указана</option><option value="RESTAURANT">Рестораны и кафе</option><option value="BEAUTY">Салоны красоты</option><option value="SHOP">Магазины</option><option value="SERVICE">Услуги</option></select></div>
      <button className="btn-primary col-span-2" disabled={busy}>{busy ? "Загружаем…" : "Загрузить"}</button>
      {result && <p className="col-span-2 text-sm text-tiffany">{result}</p>}
    </form>
  );
}
