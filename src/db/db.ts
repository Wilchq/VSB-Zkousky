import Dexie, { type EntityTable } from 'dexie';
import type {
  ActiveRun,
  Card,
  ContentSync,
  ExamAttempt,
  ImageData,
  ImageMeta,
  Lesson,
  LessonActivity,
  LessonProgress,
  MapEdge,
  MapNode,
  MapResult,
  BlockResponse,
  Highlight,
  SectionMark,
  SectionState,
  Note,
  ReviewLog,
  ReviewState,
  Settings,
  StudySession,
  Subject,
  Topic,
  TopicImage,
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
  images: EntityTable<ImageMeta, 'id'>;
  imageBlobs: EntityTable<ImageData, 'id'>;
  imageThumbs: EntityTable<ImageData, 'id'>;
  topicImages: EntityTable<TopicImage, 'id'>;
  lessons: EntityTable<Lesson, 'id'>;
  lessonProgress: EntityTable<LessonProgress, 'lessonId'>;
  blockResponses: EntityTable<BlockResponse, 'id'>;
  lessonActivity: EntityTable<LessonActivity, 'id'>;
  highlights: EntityTable<Highlight, 'id'>;
  sectionMarks: EntityTable<SectionMark, 'id'>;
  sectionStates: EntityTable<SectionState, 'id'>;
  mapNodes: EntityTable<MapNode, 'id'>;
  mapEdges: EntityTable<MapEdge, 'id'>;
  mapResults: EntityTable<MapResult, 'id'>;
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

  // Verze 2 – obrázky (zadání v2, sekce 8): metadata, data a náhledy odděleně, galerie okruhů,
  // multiEntry indexy imageRefs u karet a poznámek.
  db.version(2)
    .stores({
      notes: 'id, topicId, sourceKey, *imageRefs',
      cards: 'id, topicId, type, sourceKey, starred, *imageRefs',
      images: 'id, createdAt',
      imageBlobs: 'id',
      imageThumbs: 'id',
      topicImages: 'id, topicId, imageId, [topicId+order], sourceKey',
    })
    .upgrade(async (tx) => {
      await tx
        .table('notes')
        .toCollection()
        .modify((n: { imageRefs?: string[] }) => {
          if (!Array.isArray(n.imageRefs)) n.imageRefs = [];
        });
      await tx
        .table('cards')
        .toCollection()
        .modify((c: { imageRefs?: string[] }) => {
          if (!Array.isArray(c.imageRefs)) c.imageRefs = [];
        });
    });

  // Verze 3 – Učebnice (zadání v3, sekce 8): lekce, postup čtení, odpovědi z bloků, dny čtení
  // a vazba karty na lekci. Existující data se nemění – karty bez lessonId jsou běžné karty.
  db.version(3).stores({
    cards: 'id, topicId, type, sourceKey, starred, *imageRefs, lessonId',
    lessons: 'id, subjectId, topicId, [topicId+order], sourceKey, *imageRefs',
    lessonProgress: 'lessonId, subjectId, lastOpenedAt',
    blockResponses: 'id, lessonId',
    lessonActivity: 'id, lessonId, subjectId, studyDay',
  });

  // Verze 4 – zvýrazňování a priority sekcí ve skriptech. Nové tabulky, existující data se nemění.
  db.version(4).stores({
    highlights: 'id, noteId',
    sectionMarks: 'id, noteId',
  });

  // Verze 5 – Kurzy: předmět má druh (`kind`: subject | course), index kvůli oddělení kurzů od předmětů.
  // Údaje kurzu (`course`) jsou neindexované pole předmětu. Existující předměty dostanou kind 'subject'.
  db.version(5)
    .stores({ subjects: 'id, name, isSample, kind' })
    .upgrade(async (tx) => {
      await tx
        .table('subjects')
        .toCollection()
        .modify((s: { kind?: string }) => {
          if (s.kind !== 'course') s.kind = 'subject';
        });
    });

  // Verze 6 – myšlenková mapa: uzly (úpravy kostry, importované a ruční), vazby a výsledky cvičení.
  // Nové tabulky, existující data se nemění.
  db.version(6).stores({
    mapNodes: 'id, subjectId, topicId, linkId, sourceKey',
    mapEdges: 'id, subjectId, from, to, sourceKey',
    mapResults: 'id, subjectId, finishedAt',
  });

  // Verze 7 – režim zakrytí ve skriptech: stav sekcí (umím / ještě ne). Nová tabulka; poznámky dostávají
  // nepovinná neindexovaná pole previousContent / previousAt (bez migrace dat).
  db.version(7).stores({
    sectionStates: 'id, noteId',
  });

  // Další verze přidávej sem: db.version(8).stores({ ... }).upgrade(...)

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
    d.images,
    d.imageBlobs,
    d.imageThumbs,
    d.topicImages,
    d.lessons,
    d.lessonProgress,
    d.blockResponses,
    d.lessonActivity,
    d.highlights,
    d.sectionMarks,
    d.sectionStates,
    d.mapNodes,
    d.mapEdges,
    d.mapResults,
  ];
}

export function newId(): string {
  return crypto.randomUUID();
}
