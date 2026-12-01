"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function CampaignForm() {
  const router = useRouter();
  const [f, setF] = useState({ name: "", country: "Россия", region: "", city: "", category: "", limit: "200", notes: "" });
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    const res = await fetch("/api/campaigns", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(f) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return setErr(j.error ?? "Ошибка");
    setF({ ...f, name: "" });
    router.refresh();
  }
  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-3">
      <div className="col-span-2"><label className="label">Название</label><input className="input" value={f.name} onChange={set("name")} required /></div>
      <div><label className="label">Страна</label><input className="input" value={f.country} onChange={set("country")} /></div>
      <div><label className="label">Регион</label><input className="input" value={f.region} onChange={set("region")} /></div>
      <div><label className="label">Город</label><input className="input" value={f.city} onChange={set("city")} /></div>
      <div><label className="label">Категория</label>
        <select className="input" value={f.category} onChange={set("category")}>
          <option value="">Любая</option><option value="RESTAURANT">Рестораны и кафе</option><option value="BEAUTY">Салоны красоты</option><option value="SHOP">Магазины</option><option value="SERVICE">Услуги</option>
        </select></div>
      <div><label className="label">Лимит компаний</label><input className="input" type="number" min={1} max={5000} value={f.limit} onChange={set("limit")} /></div>
      <div className="col-span-2"><label className="label">Заметки</label><textarea className="input" value={f.notes} onChange={set("notes")} /></div>
      {err && <p className="col-span-2 text-sm text-red-300">{err}</p>}
      <button className="btn-primary col-span-2">Создать кампанию</button>
    </form>
  );
}

export function CampaignStatus({ id, status }: { id: string; status: string }) {
  const router = useRouter();
  async function set(s: string) {
    await fetch(`/api/campaigns/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ status: s }) });
    router.refresh();
  }
  return (
    <div className="flex gap-1">
      {(["ACTIVE", "PAUSED", "STOPPED"] as const).map((s) => (
        <button key={s} onClick={() => set(s)} className={`rounded-lg px-2 py-1 text-xs ${status === s ? "bg-tiffany/20 text-tiffany" : "text-white/50 hover:text-white"}`}>
          {s === "ACTIVE" ? "Запуск" : s === "PAUSED" ? "Пауза" : "Стоп"}
        </button>
      ))}
    </div>
  );
}
