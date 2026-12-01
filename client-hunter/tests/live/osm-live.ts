export {};
const _f = globalThis.fetch; globalThis.fetch = (u: any, o: any = {}) => _f(u, { ...o, headers: { ...(o.headers ?? {}), "user-agent": "ClientHunterAI-dev-test/2.0 (manual test)" } });
import { findArea, searchOsm } from "../../src/lib/osm";
async function main() {
const area = await findArea("Якутск", "Россия");
console.log("area", area.areaId, area.displayName.slice(0, 60));
for (const cat of ["BEAUTY", "RESTAURANT"] as const) {
  const t = Date.now();
  const list = await searchOsm(area, cat, { city: "Якутск", region: "", country: "Россия", limit: 300 });
  const noSite = list.filter((c) => !c.website).length;
  const withPhone = list.filter((c) => c.phone).length;
  console.log(cat, "found", list.length, "noSite", noSite, "withPhone", withPhone, "ms", Date.now() - t);
  console.log("  sample:", list.slice(0, 3).map((c) => `${c.name} | ${c.phone || "-"} | ${c.website || "-"} | ${c.address || "-"}`).join("  ||  "));
}
}
main().catch((e) => { console.error("ERR", e.message); process.exit(1); });
