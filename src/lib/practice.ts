import { clozeAnswer } from './cloze';
import type { Card } from './model';
import { percent } from './duration';
import { shuffle, type Rng } from './shuffle';

/** Otázka v kvízu / testu – u mcq s pevným zamíchaným pořadím možností. */
export interface PracticeQuestion {
  cardId: string;
  /** Pořadí indexů možností (mcq). */
  optionOrder?: number[];
}

/** Odpověď: výběr (mcq = index v původních možnostech, truefalse = 0 pravda / 1 nepravda) nebo text. */
export type PracticeAnswer = { kind: 'choice'; index: number } | { kind: 'text'; text: string };

export function buildQuestions(cards: readonly Card[], rng: Rng): PracticeQuestion[] {
  return cards.map((c) => (c.type === 'mcq' ? { cardId: c.id, optionOrder: shuffle(c.options.map((_, i) => i), rng) } : { cardId: c.id }));
}

/** Karty, které se vyhodnocují automaticky (výběr); ostatní hodnotí uživatel sám. */
export function isChoiceCard(card: Card): card is Extract<Card, { type: 'mcq' | 'truefalse' }> {
  return card.type === 'mcq' || card.type === 'truefalse';
}

export function isChoiceCorrect(card: Card, index: number): boolean {
  if (card.type === 'mcq') return index === card.correctIndex;
  if (card.type === 'truefalse') return (index === 0) === card.correctBool;
  return false;
}

/** Text správné odpovědi (pro seznam chyb). */
export function correctAnswerText(card: Card): string {
  switch (card.type) {
    case 'flashcard':
    case 'open':
      return card.answer;
    case 'mcq':
      return card.options[card.correctIndex];
    case 'truefalse':
      return card.correctBool ? 'Pravda' : 'Nepravda';
    case 'cloze':
      return clozeAnswer(card.question, card.clozeIndex);
  }
}

export function answerText(card: Card, answer: PracticeAnswer | undefined): string {
  if (!answer) return '';
  if (answer.kind === 'text') return answer.text;
  if (card.type === 'mcq') return card.options[answer.index] ?? '';
  if (card.type === 'truefalse') return answer.index === 0 ? 'Pravda' : 'Nepravda';
  return '';
}

export function isAnswered(answer: PracticeAnswer | undefined): boolean {
  return !!answer && (answer.kind === 'choice' || answer.text.trim().length > 0);
}

/** Potřebuje odpověď vlastní vyhodnocení (otevřená / kartička s napsanou odpovědí)? */
export function needsSelfEval(card: Card, answer: PracticeAnswer | undefined): boolean {
  return !isChoiceCard(card) && isAnswered(answer);
}

export interface QuestionResult {
  cardId: string;
  topicId: string;
  correct: boolean;
}

/** Vyhodnocení testu: výběr automaticky, otevřené podle vlastního hodnocení, nezodpovězené = špatně. */
export function scoreQuestions(
  questions: readonly PracticeQuestion[],
  cards: ReadonlyMap<string, Card>,
  answers: readonly (PracticeAnswer | undefined)[],
  selfEval: readonly (boolean | undefined)[],
): { results: QuestionResult[]; correctCount: number; percent: number } {
  const results: QuestionResult[] = [];
  questions.forEach((q, i) => {
    const card = cards.get(q.cardId);
    if (!card) return;
    const answer = answers[i];
    let correct = false;
    if (answer && isAnswered(answer)) {
      correct = answer.kind === 'choice' ? isChoiceCorrect(card, answer.index) : selfEval[i] === true;
    }
    results.push({ cardId: card.id, topicId: card.topicId, correct });
  });
  const correctCount = results.filter((r) => r.correct).length;
  return { results, correctCount, percent: percent(correctCount, results.length) };
}

export interface TopicScore {
  topicId: string;
  correct: number;
  total: number;
  percent: number;
}

export function scoreByTopic(results: readonly QuestionResult[]): TopicScore[] {
  const map = new Map<string, { correct: number; total: number }>();
  for (const r of results) {
    const s = map.get(r.topicId) ?? { correct: 0, total: 0 };
    s.total++;
    if (r.correct) s.correct++;
    map.set(r.topicId, s);
  }
  return [...map.entries()]
    .map(([topicId, s]) => ({ topicId, ...s, percent: percent(s.correct, s.total) }))
    .sort((a, b) => a.percent - b.percent);
}

/* ---------- Časovač testu (podle časových značek, ne tiků) ---------- */

export function remainingMs(deadline: number, now: number): number {
  return Math.max(0, deadline - now);
}

/** „mm:ss“ (nebo „h:mm:ss“). */
export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/**
 * Text pro čtečky obrazovky – mění se jen po celých minutách a v poslední minutě (30 s, 10 s),
 * aby se neohlašovala každá sekunda.
 */
export function timerAnnouncement(ms: number): string {
  if (ms <= 0) return 'Čas vypršel.';
  if (ms <= 10_000) return 'Zbývá 10 sekund.';
  if (ms <= 30_000) return 'Zbývá 30 sekund.';
  if (ms <= 60_000) return 'Zbývá poslední minuta.';
  const minutes = Math.ceil(ms / 60_000);
  const word = minutes === 1 ? 'minuta' : minutes < 5 ? 'minuty' : 'minut';
  return `Zbývá ${minutes} ${word}.`;
}
