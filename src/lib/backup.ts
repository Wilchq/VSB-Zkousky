import { z } from 'zod';
import type {
  ActiveRun,
  Card,
  ContentSync,
  ExamAttempt,
  ImageMeta,
  BlockResponse,
  Highlight,
  SectionMark,
  SectionState,
  Lesson,
  LessonActivity,
  LessonProgress,
  MapEdge,
  MapNode,
  MapResult,
  Note,
  ReviewLog,
  ReviewState,
  Settings,
  StudySession,
  Subject,
  Topic,
  TopicImage,
} from './model';
import { PALETTE_KEYS } from './palette';
import { formatLocalDate } from './studyDay';

import { SCHEMA_VERSION } from './schemaVersion';

export { SCHEMA_VERSION };

export const BACKUP_FORMAT = 'studijni-zaloha';

export interface BackupData {
  subjects: Subject[];
  topics: Topic[];
  notes: Note[];
  cards: Card[];
  reviewStates: ReviewState[];
  reviewLogs: ReviewLog[];
  studySessions: StudySession[];
  examAttempts: ExamAttempt[];
  activeRuns: ActiveRun[];
  contentSync: ContentSync[];
  settings: Settings[];
  /** Metadata obrázků – binární data jsou v ZIPu ve složce obrazky/. */
  images: ImageMeta[];
  topicImages: TopicImage[];
  lessons: Lesson[];
  lessonProgress: LessonProgress[];
  blockResponses: BlockResponse[];
  lessonActivity: LessonActivity[];
  highlights: Highlight[];
  sectionMarks: SectionMark[];
  sectionStates: SectionState[];
  mapNodes: MapNode[];
  mapEdges: MapEdge[];
  mapResults: MapResult[];
}

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  verzeSchematu: number;
  /** ISO 8601 */
  exportovano: string;
  data: BackupData;
}

export const BACKUP_TABLES = [
  'subjects',
  'topics',
  'notes',
  'cards',
  'reviewStates',
  'reviewLogs',
  'studySessions',
  'examAttempts',
  'activeRuns',
  'contentSync',
  'settings',
  'images',
  'topicImages',
  'lessons',
  'lessonProgress',
  'blockResponses',
  'lessonActivity',
  'highlights',
  'sectionMarks',
  'sectionStates',
  'mapNodes',
  'mapEdges',
  'mapResults',
] as const satisfies readonly (keyof BackupData)[];

export function createBackup(data: BackupData, now: number): BackupFile {
  return { format: BACKUP_FORMAT, verzeSchematu: SCHEMA_VERSION, exportovano: new Date(now).toISOString(), data };
}

/** studijni-zaloha-YYYY-MM-DD.json (místní datum). */
export function backupFileName(now: number): string {
  return `studijni-zaloha-${formatLocalDate(new Date(now))}.json`;
}

/* ---------- Schéma zálohy (aktuální verze) ---------- */

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const optStr = z.string().optional();

const subjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.enum(PALETTE_KEYS as [string, ...string[]]).catch('indigo'),
  examDate: day.optional(),
  examNote: optStr,
  isSample: z.boolean(),
  createdAt: z.number(),
  style: z.enum(['porozumeni', 'pamet', 'mix']).optional(),
  bookView: z.enum(['lessons', 'script']).optional().catch(undefined),
  scriptPosition: optStr,
  kind: z.enum(['subject', 'course']),
  course: z
    .object({
      variant: z.string(),
      description: z.string(),
      goals: z.array(z.string()),
      sources: z.array(z.object({ name: z.string(), url: z.string(), description: optStr })),
      inReview: z.boolean(),
    })
    .optional(),
});

const topicSchema = z.object({ id: z.string(), subjectId: z.string(), name: z.string(), order: z.number() });

const noteSchema = z.object({
  id: z.string(),
  topicId: z.string(),
  title: z.string(),
  content: z.string(),
  sourceKey: optStr,
  source: optStr,
  imageRefs: z.array(z.string()),
  updatedAt: z.number(),
  previousContent: optStr,
  previousAt: z.number().optional(),
});

const cardBase = {
  id: z.string(),
  topicId: z.string(),
  question: z.string(),
  explanation: optStr,
  tags: z.array(z.string()),
  starred: z.boolean(),
  sourceKey: optStr,
  source: optStr,
  image: z.object({ imageId: z.string(), alt: z.string() }).optional(),
  imageRefs: z.array(z.string()),
  lessonId: optStr,
  lessonPageId: optStr,
  createdAt: z.number(),
  updatedAt: z.number(),
};

const imageMetaSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{64}$/),
  mime: z.enum(['image/webp', 'image/png', 'image/jpeg', 'image/svg+xml']),
  width: z.number(),
  height: z.number(),
  bytes: z.number(),
  createdAt: z.number(),
});

const topicImageSchema = z.object({
  id: z.string(),
  topicId: z.string(),
  imageId: z.string(),
  caption: z.string(),
  source: optStr,
  order: z.number(),
  sourceKey: optStr,
});

const cardSchema = z.discriminatedUnion('type', [
  z.object({ ...cardBase, type: z.literal('flashcard'), answer: z.string() }),
  z.object({ ...cardBase, type: z.literal('open'), answer: z.string() }),
  z.object({ ...cardBase, type: z.literal('mcq'), options: z.array(z.string()), correctIndex: z.number().int() }),
  z.object({ ...cardBase, type: z.literal('truefalse'), correctBool: z.boolean() }),
  z.object({ ...cardBase, type: z.literal('cloze'), clozeIndex: z.number().int().min(1) }),
]);

const reviewStateSchema = z.object({
  cardId: z.string(),
  ease: z.number(),
  intervalDays: z.number(),
  reps: z.number(),
  lapses: z.number(),
  dueDay: day,
  lastReviewedAt: z.number().optional(),
  state: z.enum(['new', 'learning', 'review']),
});

const modeSchema = z.enum(['srs', 'quiz', 'exam']);

const reviewLogSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  topicId: z.string(),
  subjectId: z.string(),
  timestamp: z.number(),
  studyDay: day,
  mode: modeSchema,
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).optional(),
  correct: z.boolean(),
  wasNew: z.boolean(),
  durationMs: z.number(),
});

const studySessionSchema = z.object({
  id: z.string(),
  mode: modeSchema,
  subjectId: optStr,
  startedAt: z.number(),
  endedAt: z.number(),
  cardsReviewed: z.number(),
  correctCount: z.number(),
});

const examAttemptSchema = z.object({
  id: z.string(),
  subjectId: z.string(),
  startedAt: z.number(),
  finishedAt: z.number(),
  timeLimitMin: z.number(),
  questionCount: z.number(),
  correctCount: z.number(),
  percent: z.number(),
  grade: z.number(),
  answers: z.array(z.object({ cardId: z.string(), correct: z.boolean() })),
});

const activeRunSchema = z.object({ id: z.string(), kind: modeSchema, state: z.unknown(), updatedAt: z.number() });

const contentSyncSchema = z.object({
  fileKey: z.string(),
  hash: z.string(),
  syncedAt: z.number(),
  cardKeys: z.array(z.string()).optional(),
  everCardKeys: z.array(z.string()).optional(),
});

const settingsSchema = z.object({
  id: z.literal('app'),
  theme: z.enum(['light', 'dark', 'system']),
  newCardsPerDay: z.number(),
  maxReviewsPerDay: z.number(),
  dayStartHour: z.number(),
  gradeScale: z.tuple([z.number(), z.number(), z.number(), z.number()]),
  defaultExamMinutes: z.number(),
  defaultExamQuestions: z.number(),
  lastBackupAt: z.number().optional(),
  readerFontSize: z.union([z.literal(16), z.literal(18), z.literal(20)]).optional(),
  readerFont: z.enum(['sans', 'serif']).optional(),
});

const strArr = z.array(z.string());
const checkBase = { type: z.literal('check'), id: optStr, question: z.string(), explanation: z.string(), required: z.boolean() };

const lessonBlockSchema = z.union([
  z.object({ type: z.literal('text'), id: optStr, content: z.string() }),
  z.object({ type: z.literal('estimate'), id: optStr, question: z.string(), options: strArr.optional(), reveal: z.string() }),
  z.object({ type: z.literal('why'), id: optStr, question: z.string(), answer: z.string() }),
  z.object({ ...checkBase, kind: z.literal('mcq'), options: strArr, correctIndex: z.number().int() }),
  z.object({ ...checkBase, kind: z.literal('truefalse'), correctBool: z.boolean() }),
  z.object({ ...checkBase, kind: z.literal('open'), answer: z.string() }),
  z.object({ type: z.literal('ownWords'), id: optStr, prompt: z.string(), model: z.string() }),
  z.object({
    type: z.literal('steps'),
    id: optStr,
    title: optStr,
    intro: optStr,
    steps: z.array(z.object({ content: z.string(), why: z.string() })),
  }),
  z.object({ type: z.literal('expand'), id: optStr, title: z.string(), content: z.string() }),
  z.object({ type: z.literal('mnemonic'), id: optStr, content: z.string() }),
  z.object({ type: z.literal('hook'), id: optStr, content: z.string() }),
  z.object({ type: z.literal('summary'), id: optStr, points: strArr }),
  z.object({ type: z.literal('terms'), id: optStr, terms: z.array(z.object({ term: z.string(), meaning: z.string(), pageId: optStr })) }),
  z.object({ type: z.literal('task'), id: optStr, prompt: z.string(), hint: optStr, solution: z.string() }),
]);

const lessonSchema = z.object({
  id: z.string(),
  subjectId: z.string(),
  topicId: z.string(),
  order: z.number(),
  title: z.string(),
  goals: strArr,
  prerequisites: strArr,
  followUps: strArr,
  reason: optStr,
  minutes: z.number().optional(),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  style: z.enum(['porozumeni', 'pamet', 'mix']).optional(),
  source: optStr,
  pages: z.array(z.object({ id: z.string(), title: optStr, blocks: z.array(lessonBlockSchema) })),
  sourceKey: optStr,
  imageRefs: strArr,
  createdAt: z.number(),
  updatedAt: z.number(),
});

const lessonProgressSchema = z.object({
  lessonId: z.string(),
  subjectId: z.string(),
  startedAt: z.number(),
  lastPageId: optStr,
  lastPageIndex: z.number().optional(),
  lastOpenedAt: z.number(),
  completedAt: z.number().optional(),
  cardsReleasedAt: z.number().optional(),
  readingMs: z.number(),
});

const blockResponseSchema = z.object({
  id: z.string(),
  lessonId: z.string(),
  blockKey: z.string(),
  kind: z.enum(['estimate', 'why', 'check', 'ownWords', 'steps', 'task']),
  answerText: optStr,
  answerIndex: z.number().int().optional(),
  answerBool: z.boolean().optional(),
  correct: z.boolean().optional(),
  selfRating: z.enum(['ano', 'castecne', 'ne']).optional(),
  revealed: z.boolean(),
  attempts: z.number(),
  answeredAt: z.number(),
  studyDay: day,
});

const lessonActivitySchema = z.object({ id: z.string(), lessonId: z.string(), subjectId: z.string(), studyDay: day, readingMs: z.number() });

const highlightSchema = z.object({
  id: z.string(),
  noteId: z.string(),
  color: z.enum(['yellow', 'green', 'blue', 'red']).catch('yellow'),
  exact: z.string(),
  prefix: z.string(),
  suffix: z.string(),
  start: z.number(),
  comment: optStr,
  heading: z.string().optional(),
  lost: z.boolean().optional(),
  lostIgnored: z.boolean().optional(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

const sectionMarkSchema = z.object({
  id: z.string(),
  noteId: z.string(),
  slug: z.string(),
  heading: z.string(),
  index: z.number(),
  priority: z.enum(['exam', 'minor', 'skip']),
  lost: z.boolean().optional(),
  updatedAt: z.number(),
});

const sectionStateSchema = z.object({
  id: z.string(),
  noteId: z.string(),
  slug: z.string(),
  heading: z.string(),
  index: z.number(),
  status: z.enum(['known', 'notYet']),
  lost: z.boolean().optional(),
  updatedAt: z.number(),
});

const mapOriginSchema = z.enum(['auto', 'import', 'manual']);
const mapLinkSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('lesson'), lessonId: z.string(), pageId: z.string().optional() }),
  z.object({ kind: z.literal('note'), noteId: z.string(), slug: z.string().optional() }),
]);

const mapNodeSchema = z.object({
  id: z.string(),
  subjectId: z.string(),
  origin: mapOriginSchema,
  title: z.string().optional(),
  description: z.string().optional(),
  topicId: z.string().optional(),
  link: mapLinkSchema.optional(),
  linkId: z.string().optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  deleted: z.boolean().optional(),
  sourceKey: z.string().optional(),
  updatedAt: z.number(),
});

const mapEdgeSchema = z.object({
  id: z.string(),
  subjectId: z.string(),
  origin: mapOriginSchema,
  from: z.string(),
  to: z.string(),
  type: z.enum(['contains', 'leadsTo', 'prerequisite', 'example', 'contrast', 'related']),
  label: z.string().optional(),
  deleted: z.boolean().optional(),
  sourceKey: z.string().optional(),
  updatedAt: z.number(),
});

const mapResultSchema = z.object({
  id: z.string(),
  subjectId: z.string(),
  mode: z.enum(['assemble', 'recall']),
  score: z.number(),
  correct: z.number(),
  missing: z.number(),
  extra: z.number(),
  total: z.number(),
  finishedAt: z.number(),
  studyDay: z.string(),
});

const backupDataSchema = z.object({
  subjects: z.array(subjectSchema),
  topics: z.array(topicSchema),
  notes: z.array(noteSchema),
  cards: z.array(cardSchema),
  reviewStates: z.array(reviewStateSchema),
  reviewLogs: z.array(reviewLogSchema),
  studySessions: z.array(studySessionSchema),
  examAttempts: z.array(examAttemptSchema),
  activeRuns: z.array(activeRunSchema),
  contentSync: z.array(contentSyncSchema),
  settings: z.array(settingsSchema),
  images: z.array(imageMetaSchema),
  topicImages: z.array(topicImageSchema),
  lessons: z.array(lessonSchema),
  lessonProgress: z.array(lessonProgressSchema),
  blockResponses: z.array(blockResponseSchema),
  lessonActivity: z.array(lessonActivitySchema),
  highlights: z.array(highlightSchema),
  sectionMarks: z.array(sectionMarkSchema),
  sectionStates: z.array(sectionStateSchema),
  mapNodes: z.array(mapNodeSchema),
  mapEdges: z.array(mapEdgeSchema),
  mapResults: z.array(mapResultSchema),
});

const backupHeaderSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  verzeSchematu: z.number().int().min(0),
  exportovano: z.string(),
  data: z.record(z.string(), z.unknown()),
});

/* ---------- Migrace starších záloh ---------- */

/** Migrace dat zálohy z verze `n` na `n + 1`. Přidává se spolu s novou db.version(). */
export type BackupMigration = (data: Record<string, unknown>) => Record<string, unknown>;

const withImageRefs = (rows: unknown): unknown =>
  Array.isArray(rows) ? rows.map((r) => (typeof r === 'object' && r !== null ? { imageRefs: [], ...r } : r)) : rows;

export const BACKUP_MIGRATIONS: Record<number, BackupMigration> = {
  // 1 → 2: obrázky – prázdné tabulky obrázků a imageRefs u karet a poznámek.
  1: (data) => ({
    ...data,
    notes: withImageRefs(data.notes),
    cards: withImageRefs(data.cards),
    images: [],
    topicImages: [],
  }),
  // 2 → 3: Učebnice – prázdné tabulky lekcí; karty a předměty se nemění (vazba na lekci je volitelná).
  2: (data) => ({
    ...data,
    lessons: [],
    lessonProgress: [],
    blockResponses: [],
    lessonActivity: [],
  }),
  // 3 → 4: zvýrazňování a priority sekcí – prázdné tabulky, poznámky se nemění.
  3: (data) => ({
    ...data,
    highlights: [],
    sectionMarks: [],
  }),
  // 4 → 5: Kurzy – všechny dosavadní předměty jsou předměty (kind 'subject'), kurzy ve starší záloze nejsou.
  4: (data) => ({
    ...data,
    subjects: Array.isArray(data.subjects)
      ? data.subjects.map((s) => (typeof s === 'object' && s !== null ? { ...s, kind: 'subject' } : s))
      : data.subjects,
  }),
  // 5 → 6: myšlenková mapa – prázdné tabulky, ostatní data se nemění.
  5: (data) => ({
    ...data,
    mapNodes: [],
    mapEdges: [],
    mapResults: [],
  }),
  // 6 → 7: režim zakrytí – prázdná tabulka stavů sekcí, poznámky se nemění (previousContent je nepovinné).
  6: (data) => ({
    ...data,
    sectionStates: [],
  }),
};

export function migrateBackupData(
  data: Record<string, unknown>,
  fromVersion: number,
  toVersion: number = SCHEMA_VERSION,
  migrations: Record<number, BackupMigration> = BACKUP_MIGRATIONS,
): Record<string, unknown> {
  let current = data;
  for (let v = fromVersion; v < toVersion; v++) {
    const migrate = migrations[v];
    if (!migrate) throw new Error(`Chybí migrace zálohy z verze ${v} na ${v + 1}.`);
    current = migrate(current);
  }
  return current;
}

/* ---------- Načtení zálohy ze souboru ---------- */

export interface BackupParseResult {
  backup?: BackupFile;
  errors: string[];
  /** Záloha byla ve starší verzi a převedla se. */
  migratedFrom?: number;
}

export function parseBackupText(
  text: string,
  options: { schemaVersion?: number; migrations?: Record<number, BackupMigration> } = {},
): BackupParseResult {
  const schemaVersion = options.schemaVersion ?? SCHEMA_VERSION;
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    return { errors: ['Soubor není platný JSON – vyber zálohu stáhnutou z této aplikace.'] };
  }
  const header = backupHeaderSchema.safeParse(raw);
  if (!header.success) {
    return { errors: ['Tohle není záloha z této aplikace (chybí „format: studijni-zaloha“). Studijní materiály importuj přes Import.'] };
  }
  const { verzeSchematu, exportovano } = header.data;
  if (verzeSchematu > schemaVersion) {
    return { errors: [`Záloha je z novější verze aplikace (schéma ${verzeSchematu}). Nejdřív aplikaci aktualizuj.`] };
  }
  let data: Record<string, unknown>;
  try {
    data = migrateBackupData(header.data.data, verzeSchematu, schemaVersion, options.migrations);
  } catch (e) {
    return { errors: [e instanceof Error ? e.message : String(e)] };
  }
  // Chybějící tabulky (např. prázdné) doplníme jako prázdné pole.
  const withDefaults = Object.fromEntries(BACKUP_TABLES.map((t) => [t, data[t] ?? []]));
  const parsed = backupDataSchema.safeParse(withDefaults);
  if (!parsed.success) {
    const errors = parsed.error.issues.slice(0, 10).map((i) => `Záloha je poškozená: ${i.path.join('.')} – ${i.message}`);
    return { errors };
  }
  return {
    backup: { format: BACKUP_FORMAT, verzeSchematu: schemaVersion, exportovano, data: parsed.data as BackupData },
    errors: [],
    migratedFrom: verzeSchematu < schemaVersion ? verzeSchematu : undefined,
  };
}

export interface BackupSummary {
  /** Předměty bez kurzů. */
  subjects: number;
  courses: number;
  topics: number;
  notes: number;
  cards: number;
  reviewLogs: number;
  examAttempts: number;
}

export function backupSummary(data: BackupData): BackupSummary {
  return {
    subjects: data.subjects.filter((s) => s.kind !== 'course').length,
    courses: data.subjects.filter((s) => s.kind === 'course').length,
    topics: data.topics.length,
    notes: data.notes.length,
    cards: data.cards.length,
    reviewLogs: data.reviewLogs.length,
    examAttempts: data.examAttempts.length,
  };
}
