import type { CardType } from './model';
import { shuffle, type Rng } from './shuffle';

export interface SelectableCard {
  id: string;
  topicId: string;
  type: CardType;
}

/**
 * Rozdělí počet otázek mezi okruhy poměrně k počtu karet (metoda největších zbytků);
 * z každého okruhu aspoň jedna, pokud to počet dovolí.
 */
export function allocateByTopic(sizes: ReadonlyMap<string, number>, count: number): Map<string, number> {
  const topics = [...sizes.entries()].filter(([, n]) => n > 0);
  const total = topics.reduce((s, [, n]) => s + n, 0);
  const target = Math.min(count, total);
  const result = new Map<string, number>(topics.map(([id]) => [id, 0]));
  if (target <= 0) return result;

  let left = target;
  if (target >= topics.length) {
    for (const [id] of topics) result.set(id, 1);
    left -= topics.length;
  }
  // Zbytek poměrně ke zbývající kapacitě okruhů.
  const capacity = topics.map(([id, n]) => ({ id, cap: n - (result.get(id) ?? 0) }));
  const capTotal = capacity.reduce((s, c) => s + c.cap, 0);
  if (left > 0 && capTotal > 0) {
    const shares = capacity.map((c) => {
      const exact = (left * c.cap) / capTotal;
      return { ...c, base: Math.min(c.cap, Math.floor(exact)), rest: exact - Math.floor(exact) };
    });
    for (const s of shares) result.set(s.id, (result.get(s.id) ?? 0) + s.base);
    let remaining = left - shares.reduce((sum, s) => sum + s.base, 0);
    const order = [...shares].sort((a, b) => b.rest - a.rest || b.cap - a.cap);
    while (remaining > 0) {
      let progressed = false;
      for (const s of order) {
        if (remaining === 0) break;
        const current = result.get(s.id) ?? 0;
        if (current < (sizes.get(s.id) ?? 0)) {
          result.set(s.id, current + 1);
          remaining--;
          progressed = true;
        }
      }
      if (!progressed) break;
    }
  }
  // Méně otázek než okruhů: po jedné z prvních okruhů (volající pořadí okruhů zamíchá).
  if (target < topics.length) {
    for (const [id] of topics.slice(0, target)) result.set(id, 1);
  }
  return result;
}

/** Zkušební test: náhodný výběr poměrně napříč okruhy, výsledek zamíchaný. */
export function selectExamQuestions(cards: readonly SelectableCard[], count: number, rng: Rng): string[] {
  const byTopic = new Map<string, string[]>();
  for (const c of cards) byTopic.set(c.topicId, [...(byTopic.get(c.topicId) ?? []), c.id]);
  // Zamíchat pořadí okruhů, aby při malém počtu otázek nebyly vybrané vždy stejné.
  const shuffledTopics = new Map(shuffle([...byTopic.entries()], rng).map(([id, ids]) => [id, ids.length]));
  const allocation = allocateByTopic(shuffledTopics, count);
  const picked: string[] = [];
  for (const [topicId, n] of allocation) {
    picked.push(...shuffle(byTopic.get(topicId) ?? [], rng).slice(0, n));
  }
  return shuffle(picked, rng);
}

/** Kvíz: náhodný výběr z vybraných typů karet. */
export function selectQuizQuestions(cards: readonly SelectableCard[], types: readonly CardType[], count: number, rng: Rng): string[] {
  return shuffle(
    cards.filter((c) => types.includes(c.type)).map((c) => c.id),
    rng,
  ).slice(0, Math.max(0, count));
}
