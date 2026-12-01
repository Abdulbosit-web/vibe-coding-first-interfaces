/**
 * REPLY PROSPECTS: какие группы компаний (категория + город) отвечают чаще,
 * и кому из таких групп мы ещё не писали. Чистые функции, без базы.
 */
export type ProspectInput = {
  id: string;
  category: string;
  city: string;
  contacted: boolean;
  replied: boolean;
  interested: boolean;
  excluded: boolean;
  doNotContact: boolean;
  score: number;
};

export type Segment = { key: string; category: string; city: string; contacted: number; replied: number; interested: number; rate: number };

export const MIN_CONTACTED = 5; // меньше — выводов не делаем

export function segments(list: ProspectInput[]): Segment[] {
  const map = new Map<string, Segment>();
  for (const c of list) {
    if (!c.contacted) continue;
    const key = `${c.category}|${c.city.toLowerCase()}`;
    const s = map.get(key) ?? { key, category: c.category, city: c.city, contacted: 0, replied: 0, interested: 0, rate: 0 };
    s.contacted++;
    if (c.replied) s.replied++;
    if (c.interested) s.interested++;
    map.set(key, s);
  }
  return [...map.values()]
    .map((s) => ({ ...s, rate: Math.round((s.replied / s.contacted) * 100) }))
    .sort((a, b) => b.rate - a.rate || b.contacted - a.contacted);
}

/** Сегменты, где доля ответов выше средней и выборка не меньше MIN_CONTACTED. */
export function winningSegments(list: ProspectInput[]): Segment[] {
  const segs = segments(list).filter((s) => s.contacted >= MIN_CONTACTED);
  const contacted = list.filter((c) => c.contacted);
  if (contacted.length === 0) return [];
  const avg = (contacted.filter((c) => c.replied).length / contacted.length) * 100;
  return segs.filter((s) => s.replied > 0 && s.rate >= avg);
}

/** Ещё не тронутые компании из «отвечающих» сегментов, по убыванию рейтинга. */
export function replyProspects(list: ProspectInput[]): { ids: string[]; basis: Segment[] } {
  const basis = winningSegments(list);
  const keys = new Set(basis.map((s) => s.key));
  const ids = list
    .filter((c) => !c.contacted && !c.excluded && !c.doNotContact && keys.has(`${c.category}|${c.city.toLowerCase()}`))
    .sort((a, b) => b.score - a.score)
    .map((c) => c.id);
  return { ids, basis };
}
