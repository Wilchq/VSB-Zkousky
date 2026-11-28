import type { PracticeAnswer, PracticeQuestion } from './practice';

/* ---------- Kvíz ---------- */

export interface QuizResult {
  cardId: string;
  correct: boolean;
  /** Co uživatel odpověděl (text) – pro seznam chyb. */
  given: string;
}

export interface QuizRunState {
  version: 1;
  subjectId: string;
  questions: PracticeQuestion[];
  index: number;
  results: QuizResult[];
  startedAt: number;
}

export function createQuizRun(subjectId: string, questions: PracticeQuestion[], startedAt: number): QuizRunState {
  return { version: 1, subjectId, questions, index: 0, results: [], startedAt };
}

export function recordQuizAnswer(run: QuizRunState, result: QuizResult): QuizRunState {
  return { ...run, results: [...run.results, result], index: run.index + 1 };
}

export function isQuizFinished(run: QuizRunState): boolean {
  return run.index >= run.questions.length;
}

export function isQuizRunState(v: unknown): v is QuizRunState {
  return typeof v === 'object' && v !== null && (v as QuizRunState).version === 1 && Array.isArray((v as QuizRunState).results);
}

/* ---------- Zkušební test ---------- */

export type ExamPhase = 'answering' | 'selfEval';

export interface ExamRunState {
  version: 1;
  subjectId: string;
  questions: PracticeQuestion[];
  answers: (PracticeAnswer | null)[];
  flagged: boolean[];
  current: number;
  startedAt: number;
  /** Konec časového limitu (časová značka) – časovač počítá podle skutečného času. */
  deadline: number;
  timeLimitMin: number;
  phase: ExamPhase;
  /** Vlastní vyhodnocení otevřených otázek po odevzdání. */
  selfEval: (boolean | null)[];
  submittedAt?: number;
}

export function createExamRun(subjectId: string, questions: PracticeQuestion[], startedAt: number, timeLimitMin: number): ExamRunState {
  return {
    version: 1,
    subjectId,
    questions,
    answers: questions.map(() => null),
    flagged: questions.map(() => false),
    current: 0,
    startedAt,
    deadline: startedAt + timeLimitMin * 60_000,
    timeLimitMin,
    phase: 'answering',
    selfEval: questions.map(() => null),
  };
}

export function setExamAnswer(run: ExamRunState, index: number, answer: PracticeAnswer | null): ExamRunState {
  if (run.phase !== 'answering') return run;
  const answers = [...run.answers];
  answers[index] = answer;
  return { ...run, answers };
}

export function toggleFlag(run: ExamRunState, index: number): ExamRunState {
  const flagged = [...run.flagged];
  flagged[index] = !flagged[index];
  return { ...run, flagged };
}

export function goTo(run: ExamRunState, index: number): ExamRunState {
  return { ...run, current: Math.max(0, Math.min(run.questions.length - 1, index)) };
}

export function submitExamRun(run: ExamRunState, now: number): ExamRunState {
  return run.phase === 'answering' ? { ...run, phase: 'selfEval', submittedAt: now, current: 0 } : run;
}

export function setSelfEval(run: ExamRunState, index: number, correct: boolean): ExamRunState {
  const selfEval = [...run.selfEval];
  selfEval[index] = correct;
  return { ...run, selfEval };
}

export function isExamRunState(v: unknown): v is ExamRunState {
  return typeof v === 'object' && v !== null && (v as ExamRunState).version === 1 && Array.isArray((v as ExamRunState).answers);
}
