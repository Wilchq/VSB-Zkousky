import type { ReviewState, StudyDay } from './model';
import { reinsertAgain } from './queue';

/** Serializovaný stav rozpracovaného sezení opakování (ukládá se do ActiveRun po každé odpovědi). */
export interface SrsRunState {
  version: 1;
  subjectId?: string;
  studyDay: StudyDay;
  queue: string[];
  position: number;
  startedAt: number;
  reviewed: number;
  correct: number;
  /** Pro „Zpět“ – posledních pár odpovědí. */
  history: SrsUndoEntry[];
}

export interface SrsUndoEntry {
  cardId: string;
  /** Stav karty před odpovědí (undefined = byla nová). */
  prevState?: ReviewState;
  logId: string;
  queue: string[];
  position: number;
  reviewed: number;
  correct: number;
}

export const MAX_UNDO = 20;

export function createRun(queue: string[], studyDay: StudyDay, startedAt: number, subjectId?: string): SrsRunState {
  return { version: 1, subjectId, studyDay, queue, position: 0, startedAt, reviewed: 0, correct: 0, history: [] };
}

export function currentCardId(run: SrsRunState): string | undefined {
  return run.queue[run.position];
}

export function isFinished(run: SrsRunState): boolean {
  return run.position >= run.queue.length;
}

/** Zbývá karet v sezení (včetně aktuální). */
export function remaining(run: SrsRunState): number {
  return Math.max(0, run.queue.length - run.position);
}

/** Posune sezení po odpovědi; karta „Znovu“ se vrátí do fronty. */
export function advanceRun(
  run: SrsRunState,
  answer: { cardId: string; prevState?: ReviewState; logId: string; again: boolean; correct: boolean },
): SrsRunState {
  const entry: SrsUndoEntry = {
    cardId: answer.cardId,
    prevState: answer.prevState,
    logId: answer.logId,
    queue: run.queue,
    position: run.position,
    reviewed: run.reviewed,
    correct: run.correct,
  };
  const queue = answer.again ? reinsertAgain(run.queue, run.position, answer.cardId) : run.queue;
  return {
    ...run,
    queue,
    position: run.position + 1,
    reviewed: run.reviewed + 1,
    correct: run.correct + (answer.correct ? 1 : 0),
    history: [...run.history, entry].slice(-MAX_UNDO),
  };
}

/** Vrátí sezení před poslední odpověď. */
export function undoRun(run: SrsRunState): { run: SrsRunState; entry: SrsUndoEntry } | null {
  const entry = run.history[run.history.length - 1];
  if (!entry) return null;
  return {
    entry,
    run: {
      ...run,
      queue: entry.queue,
      position: entry.position,
      reviewed: entry.reviewed,
      correct: entry.correct,
      history: run.history.slice(0, -1),
    },
  };
}

/** Odstraní z fronty karty, které mezitím zmizely (smazané). */
export function pruneRun(run: SrsRunState, existing: ReadonlySet<string>): SrsRunState {
  const before = run.queue.slice(0, run.position);
  const after = run.queue.slice(run.position).filter((id) => existing.has(id));
  return { ...run, queue: [...before, ...after] };
}

export function isSrsRunState(value: unknown): value is SrsRunState {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as SrsRunState).version === 1 &&
    Array.isArray((value as SrsRunState).queue) &&
    typeof (value as SrsRunState).position === 'number'
  );
}
