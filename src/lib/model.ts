/** Datový model aplikace (viz docs/zadani.md, sekce 4). */

import type { PaletteKey } from './palette';

/** Studijní den ve tvaru YYYY-MM-DD. */
export type StudyDay = string;

/** Předmět (ke zkoušce), nebo kurz (vlastní téma postavené z webových zdrojů, od schématu 5). */
export type SubjectKind = 'subject' | 'course';

export interface CourseSource {
  name: string;
  /** Jen http(s) – kontroluje import (lib/course/url.ts). */
  url: string;
  description?: string;
}

/** Údaje kurzu (jen u `kind: 'course'`); z objektu „kurz“ importu verze 4. */
export interface CourseInfo {
  /** Název zvolené varianty kurzu. */
  variant: string;
  description: string;
  /** Co budu po kurzu umět. */
  goals: string[];
  sources: CourseSource[];
  /** Karty kurzu jdou do denního opakování (výchozí ano). */
  inReview: boolean;
}

export interface Subject {
  id: string;
  name: string;
  /** Předmět, nebo kurz – kurzy se neukazují v Předmětech, Učebnici, zkouškách ani v testu. */
  kind: SubjectKind;
  /** Údaje kurzu (popis, cíle, zdroje, zařazení do opakování). */
  course?: CourseInfo;
  color: PaletteKey;
  /** YYYY-MM-DD */
  examDate?: string;
  examNote?: string;
  isSample: boolean;
  createdAt: number;
  /** Výchozí styl učebnice předmětu (zadání v3, sekce 1); bez stylu = „mix“. */
  style?: LearningStyle;
  /** Zobrazení předmětu v Učebnici: cesta lekcí, nebo skripta (souvislý text z poznámek). Bez volby = lekce. */
  bookView?: BookView;
  /** Poslední čtená sekce skript (id kotvy, viz lib/script). */
  scriptPosition?: string;
}

export type BookView = 'lessons' | 'script';

/** Barva zvýraznění s pevným významem (lib/highlights.ts). */
export type HighlightColor = 'yellow' | 'green' | 'blue' | 'red';

/**
 * Zvýraznění v poznámce (od schématu 4). Markdown poznámky se nemění – zvýraznění je ukotvené
 * podle textu (lib/anchor.ts: citát + kontext + pozice jako nápověda).
 */
export interface Highlight {
  id: string;
  noteId: string;
  color: HighlightColor;
  /** Citovaný text. */
  exact: string;
  /** Kontext před a za citátem. */
  prefix: string;
  suffix: string;
  /** Pozice citátu v textu poznámky při posledním ukotvení (nápověda). */
  start: number;
  /** Krátká poznámka ke zvýraznění. */
  comment?: string;
  /** Nadpis sekce (## / ###), ve které zvýraznění leží; '' = před prvním nadpisem. Doplní se při vykreslení. */
  heading?: string;
  /** Citát se v poznámce už nenašel – zvýraznění se nemaže, ukáže se v panelu „už nesedí“. */
  lost?: boolean;
  /** Ztracené zvýraznění, které uživatel ignoruje (v panelu se neukazuje). */
  lostIgnored?: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Priorita sekce pro zkoušku: na zkoušku / okrajově / nepotřebuju. */
export type SectionPriority = 'exam' | 'minor' | 'skip';

/** Priorita sekce poznámky (celá poznámka nebo nadpis ## / ### v ní). */
/** Stav sekce v režimu zakrytí: umím / ještě ne. */
export type SectionRecall = 'known' | 'notYet';

/** Stav vybavování sekce skript (ukotvení stejně jako SectionMark – podle nadpisu). */
export interface SectionState {
  id: string;
  noteId: string;
  /** '' = celá poznámka, jinak slug textu nadpisu. */
  slug: string;
  heading: string;
  index: number;
  status: SectionRecall;
  lost?: boolean;
  updatedAt: number;
}

export interface SectionMark {
  id: string;
  noteId: string;
  /** '' = celá poznámka, jinak slug textu nadpisu. */
  slug: string;
  /** Text nadpisu při uložení (pro panel „už nesedí“). */
  heading: string;
  /** Pořadí nadpisu v poznámce při uložení – nápověda při přejmenování nadpisu. */
  index: number;
  priority: SectionPriority;
  /** Nadpis se v poznámce už nenašel. */
  lost?: boolean;
  updatedAt: number;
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
  /** Znění před posledním přepracováním importem (přepínač „Původní znění“). */
  previousContent?: string;
  /** Kdy se znění změnilo (ms). */
  previousAt?: number;
}

/** Obrázek zobrazený u otázky karty. */
export interface CardImage {
  imageId: string;
  /** Alternativní text – nesmí prozradit odpověď. */
  alt: string;
}

export type CardType = 'flashcard' | 'mcq' | 'truefalse' | 'open' | 'cloze';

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
  /** Lekce, ke které karta patří (do opakování se zařadí až po uvolnění karet lekce). */
  lessonId?: string;
  /** Stránka lekce, kde je látka vysvětlená (pro „Vysvětlit znovu“). */
  lessonPageId?: string;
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

/**
 * Doplňovačka (zadání v3, sekce 4.6): `question` je celý text s mezerami `{{odpověď}}` / `{{odpověď::nápověda}}`,
 * karta zkouší mezeru `clozeIndex` (od 1). Každá mezera je samostatná karta; sourozenci mají stejný text v okruhu.
 */
export interface ClozeCard extends CardBase {
  type: 'cloze';
  clozeIndex: number;
}

export type Card = FlashCard | OpenCard | McqCard | TrueFalseCard | ClozeCard;

/** Obsahová část karty (bez identity a časových značek) – pro editor a import. */
type ContentKeys = 'type' | 'question' | 'explanation' | 'tags' | 'source' | 'image';

export type CardContent =
  | Pick<FlashCard, ContentKeys | 'answer'>
  | Pick<OpenCard, ContentKeys | 'answer'>
  | Pick<McqCard, ContentKeys | 'options' | 'correctIndex'>
  | Pick<TrueFalseCard, ContentKeys | 'correctBool'>
  | Pick<ClozeCard, ContentKeys | 'clozeIndex'>;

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
  /** Velikost písma čtečky lekcí v px. */
  readerFontSize?: ReaderFontSize;
  readerFont?: ReaderFont;
}

export type ReaderFontSize = 16 | 18 | 20;
export type ReaderFont = 'sans' | 'serif';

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
  cloze: 'Doplňovačka',
};

/* ---------- Učebnice (zadání v3) ---------- */

export type LearningStyle = 'porozumeni' | 'pamet' | 'mix';

export const LEARNING_STYLE_LABELS: Record<LearningStyle, string> = {
  porozumeni: 'Porozumění',
  pamet: 'Paměť',
  mix: 'Mix',
};

export type Difficulty = 1 | 2 | 3;

export const DIFFICULTY_LABELS: Record<Difficulty, string> = { 1: 'lehká', 2: 'střední', 3: 'náročná' };

export type CheckBlock =
  | { type: 'check'; id?: string; kind: 'mcq'; question: string; options: string[]; correctIndex: number; explanation: string; required: boolean }
  | { type: 'check'; id?: string; kind: 'truefalse'; question: string; correctBool: boolean; explanation: string; required: boolean }
  | { type: 'check'; id?: string; kind: 'open'; question: string; answer: string; explanation: string; required: boolean };

/** Blok stránky lekce. Interní názvy typů anglicky, v importu česky (odhadni, proc, …). */
export type LessonBlock =
  | { type: 'text'; id?: string; content: string }
  | { type: 'estimate'; id?: string; question: string; options?: string[]; reveal: string }
  | { type: 'why'; id?: string; question: string; answer: string }
  | CheckBlock
  | { type: 'ownWords'; id?: string; prompt: string; model: string }
  | { type: 'steps'; id?: string; title?: string; intro?: string; steps: { content: string; why: string }[] }
  | { type: 'expand'; id?: string; title: string; content: string }
  | { type: 'mnemonic'; id?: string; content: string }
  | { type: 'hook'; id?: string; content: string }
  | { type: 'summary'; id?: string; points: string[] }
  | { type: 'terms'; id?: string; terms: { term: string; meaning: string; pageId?: string }[] }
  /** Praktický úkol: zadání, volitelná nápověda, řešení za tlačítkem a sebehodnocení (formát v4). */
  | { type: 'task'; id?: string; prompt: string; hint?: string; solution: string };

export type LessonBlockType = LessonBlock['type'];

export interface LessonPage {
  /** Id stránky – ze souboru, jinak „s<pořadí>“. Unikátní v lekci. */
  id: string;
  title?: string;
  blocks: LessonBlock[];
}

/** Obsahová část lekce (bez identity, pořadí a časových značek) – pro import a editor. */
export interface LessonContent {
  title: string;
  goals: string[];
  reason?: string;
  minutes?: number;
  difficulty: Difficulty;
  style?: LearningStyle;
  source?: string;
  pages: LessonPage[];
}

export interface Lesson extends LessonContent {
  id: string;
  subjectId: string;
  topicId: string;
  /** Pořadí v okruhu (cesta učení = okruhy podle pořadí, v nich lekce podle order). */
  order: number;
  /** Interní id lekcí, které mají být dřív. */
  prerequisites: string[];
  /** Interní id lekcí, kde se látka použije dál. */
  followUps: string[];
  /** Id lekce ze souboru (párovací klíč importu). */
  sourceKey?: string;
  /** Id obrázků použitých v lekci – počítá collectLessonImageRefs. */
  imageRefs: string[];
  createdAt: number;
  updatedAt: number;
}

export interface LessonProgress {
  lessonId: string;
  subjectId: string;
  startedAt: number;
  /** Id stránky obsahu, „uvod“ nebo „konec“. */
  lastPageId?: string;
  /** Index stránky obsahu (pro návrat na nejbližší stránku, když stránka zmizí). */
  lastPageIndex?: number;
  lastOpenedAt: number;
  completedAt?: number;
  /** Kdy uživatel zařadil karty lekce do opakování. */
  cardsReleasedAt?: number;
  /** Přibližný čas čtení v ms. */
  readingMs: number;
}

export type SelfRating = 'ano' | 'castecne' | 'ne';

export type ResponseBlockKind = 'estimate' | 'why' | 'check' | 'ownWords' | 'steps' | 'task';

/** Odpověď nebo stav interaktivního bloku (poslední pokus). */
export interface BlockResponse {
  /** `${lessonId}:${blockKey}` */
  id: string;
  lessonId: string;
  blockKey: string;
  kind: ResponseBlockKind;
  answerText?: string;
  answerIndex?: number;
  answerBool?: boolean;
  correct?: boolean;
  selfRating?: SelfRating;
  revealed: boolean;
  attempts: number;
  answeredAt: number;
  studyDay: StudyDay;
}

/** Čtení lekce v jednom studijním dni (série dní a heatmapa – zadání v3, sekce 12). */
export interface LessonActivity {
  /** `${studyDay}:${lessonId}` */
  id: string;
  lessonId: string;
  subjectId: string;
  studyDay: StudyDay;
  readingMs: number;
}

/* ---------- Myšlenková mapa (DB v6) ---------- */

/** Typ vazby v mapě. Hierarchické (obsahuje, předpoklad) se kreslí plnou čarou, ostatní přerušovaně. */
export type MapEdgeType = 'contains' | 'leadsTo' | 'prerequisite' | 'example' | 'contrast' | 'related';

/** Odkud uzel nebo vazba pochází: kostra ze struktury, import od Clauda, ruční úprava. */
export type MapOrigin = 'auto' | 'import' | 'manual';

/** Místo výkladu: lekce (+ stránka), nebo poznámka (+ nadpis ve skriptech). */
export type MapLink = { kind: 'lesson'; lessonId: string; pageId?: string } | { kind: 'note'; noteId: string; slug?: string };

/**
 * Uložený uzel mapy. Uzly kostry se počítají ze struktury a ukládají se jen jako úprava
 * (pozice, text, smazání) pod stejným id; importované a ruční uzly jsou celé.
 */
export interface MapNode {
  /** Kostra: „a:…“ (odvozené z id obsahu), jinak UUID. */
  id: string;
  subjectId: string;
  origin: MapOrigin;
  title?: string;
  description?: string;
  /** Skupina = okruh (barva). */
  topicId?: string;
  link?: MapLink;
  /** Id lekce nebo poznámky z odkazu (index pro mazání obsahu). */
  linkId?: string;
  /** Uložená pozice (po přetažení); bez ní platí automatické rozvržení. */
  x?: number;
  y?: number;
  /** Uzel kostry smazaný uživatelem. */
  deleted?: boolean;
  /** Id z importu (vazba na uzel od Clauda). */
  sourceKey?: string;
  updatedAt: number;
}

/** Uložená vazba mapy (u kostry jen úprava typu / popisku nebo smazání pod stejným id). */
export interface MapEdge {
  id: string;
  subjectId: string;
  origin: MapOrigin;
  from: string;
  to: string;
  type: MapEdgeType;
  label?: string;
  deleted?: boolean;
  sourceKey?: string;
  updatedAt: number;
}

/** Výsledek cvičení s mapou („Poskládej si sám“, „Vybav si“). */
export interface MapResult {
  id: string;
  subjectId: string;
  mode: 'assemble' | 'recall';
  /** 0–1 */
  score: number;
  correct: number;
  missing: number;
  extra: number;
  total: number;
  finishedAt: number;
  studyDay: StudyDay;
}
