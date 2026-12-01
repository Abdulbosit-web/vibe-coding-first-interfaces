"use client";
import { motion } from "framer-motion";

export function Stat({ label, value, hint, i = 0 }: { label: string; value: string | number; hint?: string; i?: number }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.04, duration: 0.4 }}
      className="glass p-4 transition hover:-translate-y-0.5 hover:border-tiffany/40"
    >
      <div className="text-xs text-white/50">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-white">{value}</div>
      {hint && <div className="mt-1 text-[11px] text-white/40">{hint}</div>}
    </motion.div>
  );
}
