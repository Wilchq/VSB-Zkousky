import Dexie, { type EntityTable } from 'dexie';
import type {
  ActiveRun,
  Card,
  ContentSync,
  ExamAttempt,
  Note,
  ReviewLog,
  ReviewState,
  Settings,
  StudySession,
  Subject,
  Topic,
} from '../lib/model';

/**
 * PRAVIDLO: schéma se nikdy nemění na místě. Každá změna = nové db.version(n) s upgrade()
 * a zvýšení SCHEMA_VERSION v lib/schemaVersion.ts (+ migrace záloh BACKUP_MIGRATIONS v lib/backup.ts).
 */
export { SCHEMA_VERSION } from '../lib/schemaVersion';

export const DB_NAME = 'vsb-zkousky';

export type AppDB = Dexie & {
  subjects: EntityTable<Subject, 'id'>;
  topics: EntityTable<Topic, 'id'>;
  notes: EntityTable<Note, 'id'>;
  cards: EntityTable<Card, 'id'>;
  reviewStates: EntityTable<ReviewState, 'cardId'>;
  reviewLogs: EntityTable<ReviewLog, 'id'>;
  studySessions: EntityTable<StudySession, 'id'>;
  examAttempts: EntityTable<ExamAttempt, 'id'>;
  activeRuns: EntityTable<ActiveRun, 'id'>;
  contentSync: EntityTable<ContentSync, 'fileKey'>;
  settings: EntityTable<Settings, 'id'>;
};

export function createDb(name = DB_NAME): AppDB {
  const db = new Dexie(name) as AppDB;

  // Verze 1 – výchozí schéma.
  db.version(1).stores({
    subjects: 'id, name, isSample',
    topics: 'id, subjectId, [subjectId+order]',
    notes: 'id, topicId, sourceKey',
    cards: 'id, topicId, type, sourceKey, starred',
    reviewStates: 'cardId, dueDay, state',
    reviewLogs: 'id, cardId, topicId, subjectId, studyDay, timestamp, mode',
    studySessions: 'id, startedAt, subjectId',
    examAttempts: 'id, subjectId, finishedAt',
    activeRuns: 'id, kind',
    contentSync: 'fileKey',
    settings: 'id',
  });

  // Další verze přidávej sem, např.:
  // db.version(2).stores({ ... }).upgrade(async (tx) => { ... });

  return db;
}

export const db = createDb();

/** Všechny tabulky (pro transakce přes celou databázi, zálohu a mazání). */
export function allTables(d: AppDB = db) {
  return [
    d.subjects,
    d.topics,
    d.notes,
    d.cards,
    d.reviewStates,
    d.reviewLogs,
    d.studySessions,
    d.examAttempts,
    d.activeRuns,
    d.contentSync,
    d.settings,
  ];
}

export function newId(): string {
  return crypto.randomUUID();
}
