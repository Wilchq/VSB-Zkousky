import type { LessonBlock, LessonContent, LessonPage } from '../model';

/** Pomocné čisté funkce editoru lekce (zadání v3, sekce 3.7). */

export type BlockType = LessonBlock['type'];

/** Pořadí typů v nabídce „Přidat blok“. */
export const BLOCK_MENU: BlockType[] = ['text', 'estimate', 'why', 'check', 'ownWords', 'task', 'steps', 'expand', 'mnemonic', 'hook', 'summary', 'terms'];

/** Typy, kterým editor dává id (podle něj se páruje uložená odpověď – sekce 7.3). */
const NEEDS_ID: ReadonlySet<BlockType> = new Set(['estimate', 'why', 'check', 'ownWords', 'steps', 'task']);

/** Nové unikátní id ve tvaru `<prefix>-<n>`. */
export function uniqueId(prefix: string, taken: ReadonlySet<string>): string {
  for (let n = 1; ; n++) {
    const id = `${prefix}-${n}`;
    if (!taken.has(id)) return id;
  }
}

export function lessonBlockIds(lesson: Pick<LessonContent, 'pages'>): Set<string> {
  return new Set(lesson.pages.flatMap((p) => p.blocks.map((b) => b.id).filter((id): id is string => !!id)));
}

const BLOCK_ID_PREFIX: Partial<Record<BlockType, string>> = { estimate: 'odhad', why: 'proc', check: 'kontrola', ownWords: 'vlastni', steps: 'kroky', task: 'ukol' };

/** Prázdný blok daného typu (interaktivní dostanou id unikátní v lekci). */
export function newBlock(type: BlockType, takenIds: ReadonlySet<string> = new Set()): LessonBlock {
  const id = NEEDS_ID.has(type) ? { id: uniqueId(BLOCK_ID_PREFIX[type] ?? 'blok', takenIds) } : {};
  switch (type) {
    case 'text':
      return { type, content: '' };
    case 'estimate':
      return { type, ...id, question: '', reveal: '' };
    case 'why':
      return { type, ...id, question: '', answer: '' };
    case 'check':
      return { type, ...id, kind: 'mcq', question: '', options: ['', ''], correctIndex: 0, explanation: '', required: false };
    case 'ownWords':
      return { type, ...id, prompt: '', model: '' };
    case 'task':
      return { type, ...id, prompt: '', solution: '' };
    case 'steps':
      return { type, ...id, steps: [{ content: '', why: '' }, { content: '', why: '' }] };
    case 'expand':
      return { type, title: '', content: '' };
    case 'mnemonic':
    case 'hook':
      return { type, content: '' };
    case 'summary':
      return { type, points: [''] };
    case 'terms':
      return { type, terms: [{ term: '', meaning: '' }] };
  }
}

/** Nová stránka s jedním textovým blokem a id unikátním v lekci. */
export function newPage(pages: readonly Pick<LessonPage, 'id'>[]): LessonPage {
  return { id: uniqueId('stranka', new Set(pages.map((p) => p.id))), blocks: [newBlock('text')] };
}

export function emptyLessonContent(): LessonContent {
  return { title: '', goals: [''], difficulty: 2, pages: [{ id: 'stranka-1', blocks: [newBlock('text')] }] };
}

/** Posun položky o jedno místo (mimo rozsah = beze změny). */
export function moveItem<T>(items: readonly T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return [...items];
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function replaceAt<T>(items: readonly T[], index: number, value: T): T[] {
  return items.map((x, i) => (i === index ? value : x));
}

export function removeAt<T>(items: readonly T[], index: number): T[] {
  return items.filter((_, i) => i !== index);
}

/** Změna druhu bloku „Zkontroluj se“ se zachováním otázky, vysvětlení a povinnosti. */
export function changeCheckKind(block: Extract<LessonBlock, { type: 'check' }>, kind: 'mcq' | 'truefalse' | 'open'): Extract<LessonBlock, { type: 'check' }> {
  const common = { type: 'check' as const, ...(block.id !== undefined && { id: block.id }), question: block.question, explanation: block.explanation, required: block.required };
  if (kind === 'mcq') return { ...common, kind, options: block.kind === 'mcq' ? block.options : ['', ''], correctIndex: block.kind === 'mcq' ? block.correctIndex : 0 };
  if (kind === 'truefalse') return { ...common, kind, correctBool: block.kind === 'truefalse' ? block.correctBool : true };
  return { ...common, kind, answer: block.kind === 'open' ? block.answer : '' };
}

/** Úklid před uložením: ořízne názvy, vyhodí prázdné volitelné hodnoty. */
export function normalizeLessonContent(lesson: LessonContent): LessonContent {
  const out: LessonContent = {
    title: lesson.title.trim(),
    goals: lesson.goals.map((g) => g.trim()),
    difficulty: lesson.difficulty,
    pages: lesson.pages.map((p) => ({ id: p.id.trim(), ...(p.title?.trim() && { title: p.title.trim() }), blocks: p.blocks })),
  };
  if (lesson.reason?.trim()) out.reason = lesson.reason.trim();
  if (lesson.minutes !== undefined) out.minutes = lesson.minutes;
  if (lesson.style) out.style = lesson.style;
  if (lesson.source?.trim()) out.source = lesson.source.trim();
  return out;
}
