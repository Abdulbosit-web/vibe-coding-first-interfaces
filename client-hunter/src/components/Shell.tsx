"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import type { ReactNode } from "react";

const NAV = [
  { href: "/", label: "Дашборд" },
  { href: "/companies", label: "Компании" },
  { href: "/kanban", label: "Канбан" },
  { href: "/campaigns", label: "Кампании" },
  { href: "/import", label: "Импорт" },
  { href: "/analytics", label: "Аналитика" },
  { href: "/settings", label: "Настройки" },
];

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  if (path === "/login") return <>{children}</>;

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-7xl flex-col gap-4 p-3 md:flex-row md:p-6">
      <aside className="glass flex flex-row items-center gap-1 overflow-x-auto p-2 md:sticky md:top-6 md:h-fit md:w-56 md:flex-col md:items-stretch md:gap-1 md:p-4">
        <div className="hidden px-2 pb-4 md:block">
          <div className="text-xs tracking-[.3em] text-tiffany/80">CLIENT HUNTER</div>
          <div className="text-lg font-semibold">AI</div>
        </div>
        {NAV.map((n) => {
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={`whitespace-nowrap rounded-xl px-3 py-2 text-sm transition ${active ? "bg-tiffany/15 text-tiffany" : "text-white/70 hover:bg-white/5 hover:text-white"}`}
            >
              {n.label}
            </Link>
          );
        })}
        <button onClick={logout} className="ml-auto whitespace-nowrap rounded-xl px-3 py-2 text-left text-sm text-white/50 hover:text-white md:ml-0 md:mt-4">
          Выйти
        </button>
      </aside>
      <motion.main
        key={path}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
        className="min-w-0 flex-1"
      >
        {children}
      </motion.main>
    </div>
  );
}
