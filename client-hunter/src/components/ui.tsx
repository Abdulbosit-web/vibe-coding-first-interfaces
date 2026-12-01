import { motion } from "framer-motion";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode, type MouseEvent } from "react";
import type { LeadStatus } from "../lib/types";

/** Стеклянная карточка с мягким 3D-наклоном за курсором (только мышь, на тач-экранах без наклона). */
export function Card({ children, className = "", tilt = false, delay = 0 }: { children: ReactNode; className?: string; tilt?: boolean; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: MouseEvent) => {
    if (!tilt || !ref.current || matchMedia("(pointer: coarse)").matches) return;
    const r = ref.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    ref.current.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateZ(0)`;
  };
  const leave = () => { if (ref.current) ref.current.style.transform = ""; };
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.2, 0.8, 0.2, 1] }}
      onMouseMove={move}
      onMouseLeave={leave}
      className={`glass ${tilt ? "tilt glass-hover" : ""} ${className}`}
    >
      {children}
    </motion.div>
  );
}

export function Stat({ label, value, hint, accent = false, i = 0 }: { label: string; value: ReactNode; hint?: string; accent?: boolean; i?: number }) {
  return (
    <Card tilt delay={i * 0.035} className="p-4 md:p-5">
      <div className="text-[11px] font-semibold uppercase tracking-[.1em] text-white/45">{label}</div>
      <div className={`mt-2 text-3xl font-extrabold tracking-tight ${accent ? "text-tiffany" : "text-white"}`}>{value}</div>
      {hint && <div className="mt-1 text-[11px] leading-snug text-white/35">{hint}</div>}
    </Card>
  );
}

export const STATUS_STYLE: Record<LeadStatus, string> = {
  HOT: "border-orange-300/50 bg-orange-400/10 text-orange-200",
  WARM: "border-amber-200/40 bg-amber-300/10 text-amber-100",
  COLD: "border-sky-300/30 bg-sky-400/10 text-sky-200",
  NO_RESPONSE: "border-white/15 bg-white/5 text-white/60",
  DECLINED: "border-rose-300/40 bg-rose-400/10 text-rose-200",
  CONVERTED: "border-tiffany/60 bg-tiffany/15 text-tiffany",
};
export const STATUS_SHORT: Record<LeadStatus, string> = {
  HOT: "HOT", WARM: "WARM", COLD: "COLD", NO_RESPONSE: "NO RESPONSE", DECLINED: "DECLINED", CONVERTED: "CONVERTED",
};
export function StatusPill({ s }: { s: LeadStatus }) {
  return <span className={`pill ${STATUS_STYLE[s]}`}>{STATUS_SHORT[s]}</span>;
}

export function Score({ v }: { v: number }) {
  const deg = Math.round((v / 100) * 360);
  return (
    <div className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#0abab5 ${deg}deg, rgba(255,255,255,.08) 0)` }} title={`Рейтинг ${v} из 100`}>
      <div className="grid h-9 w-9 place-items-center rounded-full bg-graphite text-xs font-extrabold">{v}</div>
    </div>
  );
}

export function Header({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="h1">{title}</h1>
        {sub && <p className="muted mt-1 max-w-2xl">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Card className="p-8 text-center">
      <div className="mx-auto mb-3 h-12 w-12 rounded-2xl border border-tiffany/30 bg-tiffany/10" />
      <div className="font-semibold">{title}</div>
      {children && <div className="muted mt-2">{children}</div>}
    </Card>
  );
}

// ---------- уведомления ----------
type Toast = { id: number; text: string; tone: "ok" | "err" };
const ToastCtx = createContext<(text: string, tone?: "ok" | "err") => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    const id = Date.now() + Math.random();
    setList((l) => [...l, { id, text, tone }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), 4200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
        {list.map((t) => (
          <motion.div key={t.id} initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            className={`glass pointer-events-auto max-w-md px-4 py-3 text-sm ${t.tone === "err" ? "border-rose-400/40 text-rose-100" : "border-tiffany/40"}`}>
            {t.text}
          </motion.div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
