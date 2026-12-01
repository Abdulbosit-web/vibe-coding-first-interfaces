import { db } from "./db";
import { noWebsiteAnalysis } from "./analyze";
import { checkSite } from "./api";
import { setAnalysis } from "./store";

/**
 * Проверка сайтов пачкой: по 3 одновременно. Компании без сайта получают анализ «нет сайта» без запроса.
 * Если сервер недоступен или ключ неверный — останавливаемся сразу и возвращаем причину.
 */
export async function analyzeMany(ids: string[], onProgress: (done: number, total: number) => void, signal?: AbortSignal) {
  let done = 0;
  let fatal = "";
  const queue = [...ids];
  async function worker() {
    while (queue.length && !fatal && !signal?.aborted) {
      const id = queue.shift()!;
      const c = await db.companies.get(id);
      if (!c) continue;
      try {
        const a = c.website ? await checkSite(c.website, c.instagram) : noWebsiteAnalysis(c.instagram);
        await setAnalysis(id, a);
      } catch (e) {
        fatal = e instanceof Error ? e.message : "Ошибка проверки";
      }
      onProgress(++done, ids.length);
    }
  }
  await Promise.all([worker(), worker(), worker()]);
  return { done, error: fatal };
}
