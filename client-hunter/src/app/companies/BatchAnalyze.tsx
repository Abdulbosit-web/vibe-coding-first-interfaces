"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export function BatchAnalyze() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  async function run() {
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/companies/analyze-batch", { method: "POST" });
    const j = await res.json().catch(() => ({}));
    setBusy(false);
    setMsg(res.ok ? `Проверено: ${j.analyzed}. Осталось без проверки: ${j.remaining}.` : "Ошибка анализа");
    router.refresh();
  }
  return (
    <div className="flex items-center gap-2">
      <button className="btn-primary" onClick={run} disabled={busy}>{busy ? "Проверяем сайты…" : "Проверить сайты (до 20)"}</button>
      {msg && <span className="text-xs text-white/60">{msg}</span>}
    </div>
  );
}
