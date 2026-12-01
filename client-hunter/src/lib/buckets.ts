export type Period = "day" | "week" | "month";

const DAY = 86_400_000;
export const PERIOD_DAYS: Record<Period, number> = { day: 30, week: 84, month: 365 };

function startOfWeek(d: Date) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const wd = (x.getUTCDay() + 6) % 7; // понедельник = 0
  x.setUTCDate(x.getUTCDate() - wd);
  return x;
}

export function bucketKey(d: Date, period: Period): string {
  if (period === "day") return d.toISOString().slice(0, 10);
  if (period === "week") return startOfWeek(d).toISOString().slice(0, 10);
  return d.toISOString().slice(0, 7);
}

/** Пустые корзины за период, чтобы на графике не было «дыр» по датам без активности. */
export function emptyBuckets(period: Period, now = new Date()): string[] {
  const n = period === "day" ? 30 : period === "week" ? 12 : 12;
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    if (period === "day") out.push(bucketKey(new Date(now.getTime() - i * DAY), "day"));
    else if (period === "week") out.push(bucketKey(new Date(now.getTime() - i * 7 * DAY), "week"));
    else {
      const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
      out.push(bucketKey(d, "month"));
    }
  }
  return [...new Set(out)];
}

export function aggregate(msgs: { direction: string; createdAt: Date }[], period: Period, now = new Date()) {
  const keys = emptyBuckets(period, now);
  const map = new Map(keys.map((k) => [k, { bucket: k, sent: 0, replies: 0 }]));
  for (const m of msgs) {
    const k = bucketKey(m.createdAt, period);
    const row = map.get(k);
    if (!row) continue;
    if (m.direction === "OUT") row.sent++;
    else row.replies++;
  }
  return keys.map((k) => map.get(k)!);
}
