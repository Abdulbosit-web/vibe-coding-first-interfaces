import { analyzeHtml, noWebsiteAnalysis, type SiteAnalysis } from "../../src/lib/analyze.js";
import { assertPublicUrl } from "./netguard.js";

const MAX_BYTES = 1_500_000;
const MAX_REDIRECTS = 4;

/** Один запрос к сайту компании, каждый редирект проверяется заново. Без обхода защит и CAPTCHA. */
export async function analyzeWebsite(url: string, instagram = ""): Promise<SiteAnalysis> {
  if (!url) return noWebsiteAnalysis(instagram);
  let target = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 9000);
  try {
    let res: Response | null = null;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublicUrl(target);
      res = await fetch(target, {
        signal: ctrl.signal,
        redirect: "manual",
        headers: { "user-agent": "ClientHunterAI/2.0 (site-quality-check)", accept: "text/html,*/*;q=0.5" },
      });
      const loc = res.headers.get("location");
      if (res.status >= 300 && res.status < 400 && loc) {
        target = new URL(loc, target).toString();
        continue;
      }
      break;
    }
    if (!res) throw new Error("no response");
    const reader = res.body?.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    while (reader) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      received += value.byteLength;
      if (received > MAX_BYTES) { await reader.cancel(); break; }
    }
    const html = Buffer.concat(chunks).toString("utf8");
    return analyzeHtml(html, { https: target.startsWith("https://"), httpStatus: res.status, reachable: res.ok });
  } catch {
    return analyzeHtml("", { https: target.startsWith("https://"), httpStatus: null, reachable: false });
  } finally {
    clearTimeout(timer);
  }
}
