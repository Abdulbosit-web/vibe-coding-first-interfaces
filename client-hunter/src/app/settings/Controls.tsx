"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function StopAll() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  return (
    <div className="flex items-center gap-2">
      <button className="btn-danger" onClick={async () => {
        const res = await fetch("/api/campaigns/stop-all", { method: "POST" });
        const j = await res.json().catch(() => ({}));
        setMsg(`Остановлено кампаний: ${j.stopped ?? 0}`);
        router.refresh();
      }}>Остановить все кампании</button>
      {msg && <span className="text-xs text-white/60">{msg}</span>}
    </div>
  );
}

export function Logout() {
  const router = useRouter();
  return <button className="btn-ghost" onClick={async () => { await fetch("/api/logout", { method: "POST" }); router.push("/login"); router.refresh(); }}>Выйти</button>;
}
