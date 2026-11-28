import { z } from 'zod';
import type {
  ActiveRun,
  Card,
  ContentSync,
  ExamAttempt,
  ImageMeta,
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
  subjects: number;
  topics: number;
  notes: number;
  cards: number;
  reviewLogs: number;
  examAttempts: number;
}

export function backupSummary(data: BackupData): BackupSummary {
  return {
    subjects: data.subjects.length,
    topics: data.topics.length,
    notes: data.notes.length,
    cards: data.cards.length,
    reviewLogs: data.reviewLogs.length,
    examAttempts: data.examAttempts.length,
  };
}
