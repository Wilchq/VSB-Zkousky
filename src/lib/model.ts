/** Datový model aplikace (viz docs/zadani.md, sekce 4). */

import type { PaletteKey } from './palette';

/** Studijní den ve tvaru YYYY-MM-DD. */
export type StudyDay = string;

export interface Subject {
  id: string;
  name: string;
  color: PaletteKey;
  /** YYYY-MM-DD */
  examDate?: string;
  examNote?: string;
  isSample: boolean;
  createdAt: number;
}

export interface Topic {
  id: string;
  subjectId: string;
  name: string;
  order: number;
}

export interface Note {
  id: string;
  topicId: string;
  title: string;
  /** Markdown */
  content: string;
  sourceKey?: string;
  /** Odkud informace pochází, např. „Přednáška 3, str. 12“. */
  source?: string;
  /** Id obrázků použitých v obsahu (počítá collectImageRefs). */
  imageRefs: string[];
  updatedAt: number;
}

/** Obrázek zobrazený u otázky karty. */
export interface CardImage {
  imageId: string;
  /** Alternativní text – nesmí prozradit odpověď. */
  alt: string;
}

export type CardType = 'flashcard' | 'mcq' | 'truefalse' | 'open';

interface CardBase {
  id: string;
  topicId: string;
  question: string;
  explanation?: string;
  tags: string[];
  starred: boolean;
  sourceKey?: string;
  source?: string;
  image?: CardImage;
  /** Id všech obrázků karty (pole image i Markdown) – počítá collectCardImageRefs. */
  imageRefs: string[];
  createdAt: number;
  updatedAt: number;
}

export interface FlashCard extends CardBase {
  type: 'flashcard';
  answer: string;
}

export interface OpenCard extends CardBase {
  type: 'open';
  answer: string;
}

export interface McqCard extends CardBase {
  type: 'mcq';
  options: string[];
  correctIndex: number;
}

export interface TrueFalseCard extends CardBase {
  type: 'truefalse';
  correctBool: boolean;
}

export type Card = FlashCard | OpenCard | McqCard | TrueFalseCard;

/** Obsahová část karty (bez identity a časových značek) – pro editor a import. */
type ContentKeys = 'type' | 'question' | 'explanation' | 'tags' | 'source' | 'image';

export type CardContent =
  | Pick<FlashCard, ContentKeys | 'answer'>
  | Pick<OpenCard, ContentKeys | 'answer'>
  | Pick<McqCard, ContentKeys | 'options' | 'correctIndex'>
  | Pick<TrueFalseCard, ContentKeys | 'correctBool'>;

/* ---------- Obrázky ---------- */

export type ImageMime = 'image/webp' | 'image/png' | 'image/jpeg' | 'image/svg+xml';

/** Metadata obrázku (bez dat – ta jsou v imageBlobs / imageThumbs). Id = SHA-256 obsahu. */
export interface ImageMeta {
  id: string;
  mime: ImageMime;
  width: number;
  height: number;
  bytes: number;
  createdAt: number;
}

/** Binární data obrázku nebo náhledu. */
export interface ImageData {
  id: string;
  data: ArrayBuffer;
}

/** Položka galerie okruhu. */
export interface TopicImage {
  id: string;
  topicId: string;
  imageId: string;
  caption: string;
  source?: string;
  order: number;
  sourceKey?: string;
}

export type ReviewStateKind = 'new' | 'learning' | 'review';

export interface ReviewState {
  cardId: string;
  ease: number;
  /** Vypočítaný interval PŘED zkrácením kvůli zkoušce. */
  intervalDays: number;
  reps: number;
  lapses: number;
  dueDay: StudyDay;
  lastReviewedAt?: number;
  state: ReviewStateKind;
}

export type StudyMode = 'srs' | 'quiz' | 'exam';

export type Rating = 1 | 2 | 3 | 4;

export interface ReviewLog {
  id: string;
  cardId: string;
  topicId: string;
  subjectId: string;
  timestamp: number;
  studyDay: StudyDay;
  mode: StudyMode;
  rating?: Rating;
  correct: boolean;
  wasNew: boolean;
  durationMs: number;
}

export interface StudySession {
  id: string;
  mode: StudyMode;
  subjectId?: string;
  startedAt: number;
  endedAt: number;
  cardsReviewed: number;
  correctCount: number;
}

export interface ExamAttempt {
  id: string;
  subjectId: string;
  startedAt: number;
  finishedAt: number;
  timeLimitMin: number;
  questionCount: number;
  correctCount: number;
  percent: number;
  grade: number;
  answers: { cardId: string; correct: boolean }[];
}

export type ActiveRunKind = 'srs' | 'quiz' | 'exam';

export interface ActiveRun {
  id: string;
  kind: ActiveRunKind;
  /** Serializovaný stav běhu (JSON-kompatibilní). */
  state: unknown;
  updatedAt: number;
}

export interface ContentSync {
  fileKey: string;
  hash: string;
  syncedAt: number;
  /** Id karet, které v souboru právě jsou. */
  cardKeys?: string[];
  /** Id všech karet, které kdy v souboru byly (pro zjištění karet, které ze souboru zmizely). */
  everCardKeys?: string[];
}

export type ThemeSetting = 'light' | 'dark' | 'system';

/** Hranice známek v %: [pro 1, pro 2, pro 3, pro 4]; jinak 5. */
export type GradeScale = [number, number, number, number];

export interface Settings {
  id: 'app';
  theme: ThemeSetting;
  newCardsPerDay: number;
  maxReviewsPerDay: number;
  dayStartHour: number;
  gradeScale: GradeScale;
  defaultExamMinutes: number;
  defaultExamQuestions: number;
  lastBackupAt?: number;
}

export const DEFAULT_SETTINGS: Settings = {
  id: 'app',
  theme: 'system',
  newCardsPerDay: 20,
  maxReviewsPerDay: 200,
  dayStartHour: 4,
  gradeScale: [90, 75, 60, 45],
  defaultExamMinutes: 30,
  defaultExamQuestions: 20,
};

export const CARD_TYPE_LABELS: Record<CardType, string> = {
  flashcard: 'Kartička',
  mcq: 'Výběr z možností',
  truefalse: 'Pravda / nepravda',
  open: 'Otevřená otázka',
};
