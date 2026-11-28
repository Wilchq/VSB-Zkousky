import type { BackupData } from './backup';

/** Testovací data zálohy (všechny tabulky). */
export const SAMPLE_BACKUP_DATA: BackupData = {
  subjects: [{ id: 's1', name: 'Bio', color: 'green', examDate: '2026-06-01', isSample: false, createdAt: 1 }],
  topics: [{ id: 't1', subjectId: 's1', name: 'Buňka', order: 0 }],
  notes: [{ id: 'n1', topicId: 't1', title: 'N', content: `![Schéma](obrazek:${'a'.repeat(64)})`, imageRefs: ['a'.repeat(64)], updatedAt: 2 }],
  cards: [
    { id: 'c1', topicId: 't1', type: 'flashcard', question: 'Q', answer: 'A', tags: ['a'], starred: true, imageRefs: [], createdAt: 3, updatedAt: 3 },
    { id: 'c2', topicId: 't1', type: 'mcq', question: 'Q2', options: ['a', 'b'], correctIndex: 1, tags: [], starred: false, imageRefs: [], sourceKey: 'bio-1', createdAt: 4, updatedAt: 4 },
    { id: 'c3', topicId: 't1', type: 'truefalse', question: 'T', correctBool: false, explanation: 'E', tags: [], starred: false, imageRefs: [], createdAt: 5, updatedAt: 5 },
  ],
  reviewStates: [{ cardId: 'c1', ease: 2.35, intervalDays: 8, reps: 3, lapses: 1, dueDay: '2026-05-02', lastReviewedAt: 9, state: 'review' }],
  reviewLogs: [
    { id: 'l1', cardId: 'c1', topicId: 't1', subjectId: 's1', timestamp: 9, studyDay: '2026-04-24', mode: 'srs', rating: 3, correct: true, wasNew: false, durationMs: 1200 },
  ],
  studySessions: [{ id: 'ss1', mode: 'srs', subjectId: 's1', startedAt: 1, endedAt: 2, cardsReviewed: 1, correctCount: 1 }],
  examAttempts: [
    { id: 'e1', subjectId: 's1', startedAt: 1, finishedAt: 2, timeLimitMin: 30, questionCount: 1, correctCount: 1, percent: 100, grade: 1, answers: [{ cardId: 'c1', correct: true }] },
  ],
  activeRuns: [{ id: 'srs', kind: 'srs', state: { queue: ['c1'] }, updatedAt: 3 }],
  contentSync: [{ fileKey: '/content/bio.json', hash: 'abc', syncedAt: 1, cardKeys: ['bio-1'], everCardKeys: ['bio-1'] }],
  settings: [
    { id: 'app', theme: 'dark', newCardsPerDay: 15, maxReviewsPerDay: 100, dayStartHour: 3, gradeScale: [90, 75, 60, 45], defaultExamMinutes: 30, defaultExamQuestions: 20, lastBackupAt: 5 },
  ],
  images: [{ id: 'a'.repeat(64), mime: 'image/svg+xml', width: 10, height: 10, bytes: 3, createdAt: 1 }],
  topicImages: [{ id: 'g1', topicId: 't1', imageId: 'a'.repeat(64), caption: 'Schéma', source: 'Přednáška 1', order: 0, sourceKey: 'obrazky/a.svg' }],
};

