"use client";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export function ActivityChart({ data }: { data: { bucket: string; sent: number; replies: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ left: 0, right: 8, top: 8 }}>
          <defs>
            <linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0abab5" stopOpacity={0.5} /><stop offset="100%" stopColor="#0abab5" stopOpacity={0} /></linearGradient>
            <linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#81d8d0" stopOpacity={0.45} /><stop offset="100%" stopColor="#81d8d0" stopOpacity={0} /></linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,.06)" vertical={false} />
          <XAxis dataKey="bucket" tick={{ fill: "rgba(255,255,255,.5)", fontSize: 11 }} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={{ fill: "rgba(255,255,255,.5)", fontSize: 11 }} tickLine={false} axisLine={false} width={28} />
          <Tooltip contentStyle={{ background: "#0d1b2a", border: "1px solid rgba(129,216,208,.3)", borderRadius: 12, color: "#fff" }} />
          <Area type="monotone" dataKey="sent" name="Отправлено" stroke="#0abab5" fill="url(#s)" strokeWidth={2} />
          <Area type="monotone" dataKey="replies" name="Ответы" stroke="#81d8d0" fill="url(#r)" strokeWidth={2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
