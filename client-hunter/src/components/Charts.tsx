import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const tip = { background: "rgba(11,22,38,.95)", border: "1px solid rgba(129,216,208,.3)", borderRadius: 14, color: "#fff", fontSize: 12 };
const tick = { fill: "rgba(255,255,255,.45)", fontSize: 11 };

export function ActivityChart({ data }: { data: { bucket: string; sent: number; replies: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer>
        <AreaChart data={data} margin={{ left: -8, right: 8, top: 8 }}>
          <defs>
            <linearGradient id="gs" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0abab5" stopOpacity={0.55} /><stop offset="100%" stopColor="#0abab5" stopOpacity={0} /></linearGradient>
            <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#f5c38a" stopOpacity={0.5} /><stop offset="100%" stopColor="#f5c38a" stopOpacity={0} /></linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
          <XAxis dataKey="bucket" tick={tick} tickLine={false} axisLine={false} minTickGap={24} tickFormatter={(v: string) => v.slice(5)} />
          <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} width={32} />
          <Tooltip contentStyle={tip} />
          <Area type="monotone" dataKey="sent" name="Отправлено" stroke="#0abab5" fill="url(#gs)" strokeWidth={2.2} />
          <Area type="monotone" dataKey="replies" name="Ответы" stroke="#f5c38a" fill="url(#gr)" strokeWidth={2.2} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function HoursChart({ data }: { data: { hour: number; count: number }[] }) {
  const full = Array.from({ length: 24 }, (_, h) => ({ hour: String(h).padStart(2, "0"), count: data.find((d) => d.hour === h)?.count ?? 0 }));
  return (
    <div className="h-48 w-full">
      <ResponsiveContainer>
        <BarChart data={full} margin={{ left: -16, right: 4 }}>
          <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
          <XAxis dataKey="hour" tick={tick} tickLine={false} axisLine={false} interval={2} />
          <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} width={30} />
          <Tooltip contentStyle={tip} cursor={{ fill: "rgba(129,216,208,.06)" }} />
          <Bar dataKey="count" name="Ответов" fill="#0abab5" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
