import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { COOKIE, sign } from "@/lib/session";

export async function POST(req: Request) {
  const { password = "" } = (await req.json().catch(() => ({}))) as { password?: string };
  const expected = process.env.APP_PASSWORD ?? "";
  const secret = process.env.APP_SECRET ?? "";
  if (!expected || secret.length < 32) {
    return NextResponse.json({ error: "Не настроены APP_PASSWORD и APP_SECRET (32+ символов) в .env" }, { status: 503 });
  }
  const a = Buffer.from(password), b = Buffer.from(expected);
  const ok = a.length === b.length && timingSafeEqual(a, b);
  if (!ok) return NextResponse.json({ error: "Неверный пароль" }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await sign(secret, "session-v1"), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 14,
  });
  return res;
}
