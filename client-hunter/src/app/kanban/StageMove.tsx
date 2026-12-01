"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { STAGES, STAGE_LABEL } from "@/lib/types";

export function StageMove({ id, value }: { id: string; value: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <select
      aria-label="Переместить на этап"
      className="input mt-2 py-1 text-xs"
      value={value}
      disabled={busy}
      onChange={async (e) => {
        setBusy(true);
        await fetch(`/api/companies/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ stage: e.target.value }) });
        setBusy(false);
        router.refresh();
      }}
    >
      {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
    </select>
  );
}
