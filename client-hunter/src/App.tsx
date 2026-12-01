import { lazy, Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { LayoutDashboard, Radar, Building2, Columns3, Megaphone, FileUp, LineChart, Settings as Cog, type LucideIcon } from "lucide-react";
import { ToastProvider } from "./components/ui";
import Dashboard from "./pages/Dashboard";
const Search = lazy(() => import("./pages/Search"));
const Companies = lazy(() => import("./pages/Companies"));
const CompanyPage = lazy(() => import("./pages/CompanyPage"));
const Kanban = lazy(() => import("./pages/Kanban"));
const Campaigns = lazy(() => import("./pages/Campaigns"));
const Import = lazy(() => import("./pages/Import"));
const Analytics = lazy(() => import("./pages/Analytics"));
const Settings = lazy(() => import("./pages/Settings"));

const NAV: { path: string; label: string; icon: LucideIcon }[] = [
  { path: "", label: "Дашборд", icon: LayoutDashboard },
  { path: "search", label: "Поиск", icon: Radar },
  { path: "companies", label: "Компании", icon: Building2 },
  { path: "kanban", label: "Канбан", icon: Columns3 },
  { path: "campaigns", label: "Кампании", icon: Megaphone },
  { path: "import", label: "Импорт", icon: FileUp },
  { path: "analytics", label: "Аналитика", icon: LineChart },
  { path: "settings", label: "Настройки", icon: Cog },
];
const MOBILE = ["", "search", "companies", "kanban", "settings"];

function useRoute() {
  const read = () => location.hash.replace(/^#\/?/, "");
  const [r, setR] = useState(read);
  useEffect(() => {
    const on = () => { setR(read()); window.scrollTo({ top: 0 }); };
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return r;
}

function Page({ route }: { route: string }) {
  const [head, arg] = route.split("/");
  const q = new URLSearchParams(route.split("?")[1] ?? "");
  switch (head.split("?")[0]) {
    case "": return <Dashboard />;
    case "search": return <Search />;
    case "companies": return <Companies view={q.get("view") ?? ""} />;
    case "company": return <CompanyPage id={arg ?? ""} />;
    case "kanban": return <Kanban />;
    case "campaigns": return <Campaigns />;
    case "import": return <Import />;
    case "analytics": return <Analytics />;
    case "settings": return <Settings />;
    default: return <Dashboard />;
  }
}

export default function App() {
  const route = useRoute();
  const head = route.split(/[/?]/)[0];
  const active = (p: string) => (p === "" ? head === "" : head === p || (p === "companies" && head === "company"));
  return (
    <ToastProvider>
      <div className="bg-orbs" aria-hidden />
      <div className="mx-auto flex min-h-dvh max-w-[1400px] gap-6 px-3 pb-28 pt-4 md:px-6 md:pb-10 md:pt-6">
        <aside className="glass sticky top-6 hidden h-[calc(100dvh-3rem)] w-60 shrink-0 flex-col p-4 md:flex">
          <a href="#/" className="mb-6 flex items-center gap-3 px-2 pt-1">
            <div className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-tiffany to-tiffanyDeep text-ink shadow-[0_8px_24px_-6px_rgba(10,186,181,.7)]">
              <Radar size={20} />
            </div>
            <div>
              <div className="text-[10px] font-extrabold tracking-[.32em] text-tiffany">CLIENT HUNTER</div>
              <div className="text-sm font-extrabold">AI</div>
            </div>
          </a>
          <nav className="flex flex-col gap-1">
            {NAV.map(({ path, label, icon: Icon }) => (
              <a key={path} href={`#/${path}`}
                className={`relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition ${active(path) ? "text-white" : "text-white/55 hover:bg-white/[.04] hover:text-white"}`}>
                {active(path) && <motion.span layoutId="nav" className="absolute inset-0 rounded-2xl border border-tiffany/30 bg-tiffany/10" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                <span className="relative"><Icon size={18} /></span>
                <span className="relative">{label}</span>
              </a>
            ))}
          </nav>
          <div className="mt-auto px-2 text-[11px] leading-relaxed text-white/30">
            Данные хранятся в этом браузере. Делайте резервную копию в Настройках.
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <AnimatePresence mode="wait">
            <motion.div key={head} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.28 }}>
              <Suspense fallback={<div className="glass h-40 animate-pulse" />}>
                <Page route={route} />
              </Suspense>
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <nav className="glass fixed inset-x-3 bottom-3 z-40 flex justify-around rounded-[26px] px-1 py-1.5 md:hidden" style={{ paddingBottom: "max(.375rem, env(safe-area-inset-bottom))" }}>
        {NAV.filter((n) => MOBILE.includes(n.path)).map(({ path, label, icon: Icon }) => (
          <a key={path} href={`#/${path}`} className={`flex min-w-[60px] flex-col items-center gap-0.5 rounded-2xl px-2 py-1.5 text-[10px] font-semibold ${active(path) ? "bg-tiffany/15 text-tiffany" : "text-white/55"}`}>
            <Icon size={20} />
            {label}
          </a>
        ))}
      </nav>
    </ToastProvider>
  );
}
