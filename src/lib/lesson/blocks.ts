import type { BlockResponse, Card, LessonBlock, LessonPage, ResponseBlockKind, SelfRating, StudyDay } from '../model';
import { blockKey, pageTitle } from './pages';

/**
 * Vyhodnocení interaktivních bloků lekce (zadání v3, sekce 5.2–5.3 a 7.4). Čisté funkce.
 * Odpovědi se párují podle `blockKey` (id bloku, jinak `<id stránky>-b<index>`).
 */

export type ResponseBlock = Extract<LessonBlock, { type: ResponseBlockKind }>;

/** Výsledek bloku: známkované bloky správně / napůl / špatně, ostatní jen „hotovo“. */
export type BlockOutcome = 'correct' | 'partial' | 'wrong' | 'done';

export function isResponseBlock(block: LessonBlock): block is ResponseBlock {
  return block.type === 'estimate' || block.type === 'why' || block.type === 'check' || block.type === 'ownWords' || block.type === 'steps' || block.type === 'task';
}

/** Známkované bloky: Zkontroluj se, Vysvětli vlastními slovy a Úkol (sebehodnocení po řešení). */
export function isGradedBlock(block: LessonBlock): boolean {
  return block.type === 'check' || block.type === 'ownWords' || block.type === 'task';
}

export function selfRatingOutcome(rating: SelfRating): BlockOutcome {
  return rating === 'ano' ? 'correct' : rating === 'castecne' ? 'partial' : 'wrong';
}

/**
 * Výsledek bloku podle uložené odpovědi; null = bez odpovědi. Výběr a pravda/nepravda
 * se vyhodnotí znovu proti aktuálnímu bloku (lekce se mohla mezitím upravit).
 */
export function responseOutcome(block: LessonBlock, response: BlockResponse | undefined): BlockOutcome | null {
  if (!response || !isResponseBlock(block)) return null;
  switch (block.type) {
    case 'check':
      if (block.kind === 'mcq') return response.answerIndex === undefined ? null : response.answerIndex === block.correctIndex ? 'correct' : 'wrong';
      if (block.kind === 'truefalse') return response.answerBool === undefined ? null : response.answerBool === block.correctBool ? 'correct' : 'wrong';
      return response.selfRating ? selfRatingOutcome(response.selfRating) : null;
    case 'ownWords':
    case 'task':
      return response.selfRating ? selfRatingOutcome(response.selfRating) : null;
    default:
      return response.revealed ? 'done' : null;
  }
}

/**
 * Má blok odpověď pro účely povinného bloku? Stačí jakákoli odpověď; u otevřené
 * otázky stačí odkrýt vzor (sebehodnocení je až potom).
 */
export function isAnswered(block: LessonBlock, response: BlockResponse | undefined): boolean {
  if (responseOutcome(block, response) !== null) return true;
  return ((block.type === 'check' && block.kind === 'open') || block.type === 'task') && response?.revealed === true;
}

export function isRequiredBlock(block: LessonBlock): boolean {
  return block.type === 'check' && block.required;
}

/** Na stránce je povinný blok bez odpovědi → Další je neaktivní (sekce 5.3). */
export function hasUnansweredRequired(page: LessonPage, responses: ReadonlyMap<string, BlockResponse>): boolean {
  return page.blocks.some((block, i) => isRequiredBlock(block) && !isAnswered(block, responses.get(blockKey(page, i, block))));
}

export type PageProgress = 'none' | 'todo' | 'started' | 'done';

/** Stav stránky v obsahu lekce: bez interaktivních bloků / nic / část / vše zodpovězeno. */
export function pageProgress(page: LessonPage, responses: ReadonlyMap<string, BlockResponse>): PageProgress {
  let total = 0;
  let answered = 0;
  page.blocks.forEach((block, i) => {
    if (!isResponseBlock(block)) return;
    total++;
    if (isAnswered(block, responses.get(blockKey(page, i, block)))) answered++;
  });
  if (total === 0) return 'none';
  if (answered === 0) return 'todo';
  return answered === total ? 'done' : 'started';
}

export interface RevisitItem {
  pageIndex: number;
  pageId: string;
  pageTitle: string;
  blockKey: string;
  /** Text otázky / zadání (Markdown). */
  question: string;
  outcome: BlockOutcome;
}

export interface LessonResults {
  /** Zkontroluj se: zodpovězené a správné (½ za „částečně“ se nepočítá jako správně). */
  checks: { answered: number; correct: number; total: number };
  /** Vysvětli vlastními slovy: rozložení sebehodnocení. */
  ownWords: Record<SelfRating, number>;
  /** Úkoly: rozložení sebehodnocení po ukázání řešení. */
  tasks: Record<SelfRating, number>;
  /** (správně + ½ × částečně) / zodpovězené známkované bloky; null = nic zodpovězeno. */
  score: number | null;
  /** Bloky, kde to nevyšlo – „Projdi si znovu“. */
  revisit: RevisitItem[];
}

function blockQuestion(block: ResponseBlock): string {
  switch (block.type) {
    case 'ownWords':
    case 'task':
      return block.prompt;
    case 'steps':
      return block.title ?? 'Krok za krokem';
    default:
      return block.question;
  }
}

/** Souhrn odpovědí lekce pro stránku Konec lekce a cestu učení (sekce 5.2 a 5.6). */
export function lessonResults(pages: readonly LessonPage[], responses: ReadonlyMap<string, BlockResponse>): LessonResults {
  const checks = { answered: 0, correct: 0, total: 0 };
  const ownWords: Record<SelfRating, number> = { ano: 0, castecne: 0, ne: 0 };
  const tasks: Record<SelfRating, number> = { ano: 0, castecne: 0, ne: 0 };
  let graded = 0;
  let points = 0;
  const revisit: RevisitItem[] = [];
  pages.forEach((page, pageIndex) => {
    page.blocks.forEach((block, i) => {
      if (!isResponseBlock(block)) return;
      const key = blockKey(page, i, block);
      const response = responses.get(key);
      const outcome = responseOutcome(block, response);
      if (block.type === 'check') {
        checks.total++;
        if (outcome !== null) checks.answered++;
        if (outcome === 'correct') checks.correct++;
      }
      if (block.type === 'ownWords' && response?.selfRating) ownWords[response.selfRating]++;
      if (block.type === 'task' && response?.selfRating) tasks[response.selfRating]++;
      if (outcome === null || outcome === 'done') return;
      graded++;
      points += outcome === 'correct' ? 1 : outcome === 'partial' ? 0.5 : 0;
      if (outcome !== 'correct') {
        revisit.push({ pageIndex, pageId: page.id, pageTitle: pageTitle(page, pageIndex), blockKey: key, question: blockQuestion(block), outcome });
      }
    });
  });
  return { checks, ownWords, tasks, score: graded === 0 ? null : points / graded, revisit };
}

export interface ResponseInput {
  lessonId: string;
  blockKey: string;
  kind: ResponseBlockKind;
}

export type ResponsePatch = Partial<Pick<BlockResponse, 'answerText' | 'answerIndex' | 'answerBool' | 'correct' | 'selfRating' | 'revealed'>>;

const ANSWER_FIELDS = ['answerText', 'answerIndex', 'answerBool', 'correct', 'selfRating'] as const;

/**
 * Nový stav odpovědi. `newAttempt` = nový pokus (odeslání odpovědi, „Zkusit znovu“):
 * předchozí odpověď se přepíše a počet pokusů se zvýší. Jinak se změna jen doplní
 * (např. sebehodnocení po odkrytí vzoru).
 */
export function nextResponse(prev: BlockResponse | undefined, input: ResponseInput, patch: ResponsePatch, newAttempt: boolean, now: number, studyDay: StudyDay): BlockResponse {
  const base: BlockResponse = prev && !newAttempt ? { ...prev } : { id: `${input.lessonId}:${input.blockKey}`, ...input, revealed: false, attempts: prev?.attempts ?? 0, answeredAt: now, studyDay };
  if (prev && newAttempt) for (const f of ANSWER_FIELDS) delete base[f];
  const next: BlockResponse = { ...base, ...patch, kind: input.kind, answeredAt: now, studyDay };
  if (newAttempt || !prev) next.attempts = (prev?.attempts ?? 0) + 1;
  for (const f of ANSWER_FIELDS) if (next[f] === undefined) delete next[f];
  return next;
}

/** Kam vést „Vysvětlit znovu“: lekce karty a index stránky obsahu (sekce 7.4). */
export function explainTarget(card: Pick<Card, 'lessonId' | 'lessonPageId'>, lessons: ReadonlyMap<string, { id: string; pages: readonly Pick<LessonPage, 'id'>[] }>): { lessonId: string; pageIndex: number } | null {
  if (!card.lessonId) return null;
  const lesson = lessons.get(card.lessonId);
  if (!lesson) return null;
  const index = card.lessonPageId ? lesson.pages.findIndex((p) => p.id === card.lessonPageId) : -1;
  return { lessonId: lesson.id, pageIndex: Math.max(0, index) };
}

/** Skóre v procentech pro zobrazení. */
export function scorePercent(score: number | null): number | null {
  return score === null ? null : Math.round(score * 100);
}
