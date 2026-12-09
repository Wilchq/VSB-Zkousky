import type { BackupData } from './backup';

/** Testovací data zálohy (všechny tabulky). */
export const SAMPLE_BACKUP_DATA: BackupData = {
  subjects: [{ id: 's1', name: 'Bio', color: 'green', examDate: '2026-06-01', kind: 'subject', isSample: false, createdAt: 1, style: 'porozumeni', bookView: 'script', scriptPosition: 'note-n1' },
    {
      id: 's2',
      name: 'Python od nuly',
      color: 'blue',
      kind: 'course',
      course: { variant: 'Praktická', description: 'Základy Pythonu.', goals: ['psát skripty'], sources: [{ name: 'Docs', url: 'https://docs.python.org/3/', description: 'Referenční' }], inReview: false },
      isSample: false,
      createdAt: 2,
    },
  ],
  topics: [{ id: 't1', subjectId: 's1', name: 'Buňka', order: 0 }],
  notes: [{ id: 'n1', topicId: 't1', title: 'N', content: `![Schéma](obrazek:${'a'.repeat(64)})`, imageRefs: ['a'.repeat(64)], updatedAt: 2, previousContent: 'Starší znění', previousAt: 1 }],
  cards: [
    { id: 'c1', topicId: 't1', type: 'flashcard', question: 'Q', answer: 'A', tags: ['a'], starred: true, imageRefs: [], lessonId: 'les1', lessonPageId: 'uvod', createdAt: 3, updatedAt: 3 },
    { id: 'c2', topicId: 't1', type: 'mcq', question: 'Q2', options: ['a', 'b'], correctIndex: 1, tags: [], starred: false, imageRefs: [], sourceKey: 'bio-1', createdAt: 4, updatedAt: 4 },
    { id: 'c3', topicId: 't1', type: 'truefalse', question: 'T', correctBool: false, explanation: 'E', tags: [], starred: false, imageRefs: [], createdAt: 5, updatedAt: 5 },
    { id: 'c4', topicId: 't1', type: 'cloze', question: 'Hlavní město {{Francie}} je {{Paříž}}.', clozeIndex: 2, tags: [], starred: false, imageRefs: [], sourceKey: 'geo-1#2', createdAt: 6, updatedAt: 6 },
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
  lessons: [
    {
      id: 'les1',
      subjectId: 's1',
      topicId: 't1',
      order: 0,
      title: 'Proč buňka potřebuje energii',
      goals: ['vysvětlit ATP'],
      prerequisites: [],
      followUps: [],
      reason: 'Základ všeho dalšího.',
      minutes: 12,
      difficulty: 1,
      style: 'pamet',
      pages: [
        {
          id: 'uvod',
          title: 'Úvod',
          blocks: [
            { type: 'text', content: `Text ![Schéma](obrazek:${'a'.repeat(64)})` },
            { type: 'estimate', id: 'odhad', question: 'Kde?', options: ['A', 'B'], reveal: 'Tady.' },
            { type: 'why', id: 'proc', question: 'Proč?', answer: 'Protože.' },
            { type: 'check', id: 'k1', kind: 'mcq', question: 'Q', options: ['a', 'b'], correctIndex: 1, explanation: 'E', required: true },
            { type: 'check', id: 'k2', kind: 'truefalse', question: 'Q', correctBool: false, explanation: 'E', required: false },
            { type: 'check', id: 'k3', kind: 'open', question: 'Q', answer: 'A', explanation: 'E', required: false },
            { type: 'ownWords', id: 'v1', prompt: 'Vysvětli', model: 'Vzor' },
            { type: 'steps', id: 'kr', title: 'Výpočet', steps: [{ content: '1', why: 'a' }, { content: '2', why: 'b' }] },
            { type: 'expand', title: 'Víc', content: 'Detail' },
            { type: 'mnemonic', content: 'Pomůcka' },
            { type: 'hook', content: 'Háček' },
            { type: 'summary', points: ['Bod'] },
            { type: 'terms', terms: [{ term: 'ATP', meaning: 'energie', pageId: 'uvod' }] },
          ],
        },
      ],
      sourceKey: 'bio-l1',
      imageRefs: ['a'.repeat(64)],
      createdAt: 6,
      updatedAt: 6,
    },
  ],
  lessonProgress: [{ lessonId: 'les1', subjectId: 's1', startedAt: 7, lastPageId: 'uvod', lastOpenedAt: 8, completedAt: 9, cardsReleasedAt: 9, readingMs: 60000 }],
  blockResponses: [
    { id: 'les1:k1', lessonId: 'les1', blockKey: 'k1', kind: 'check', answerIndex: 1, correct: true, revealed: true, attempts: 1, answeredAt: 8, studyDay: '2026-04-24' },
    { id: 'les1:v1', lessonId: 'les1', blockKey: 'v1', kind: 'ownWords', answerText: 'Moje', selfRating: 'castecne', revealed: true, attempts: 2, answeredAt: 8, studyDay: '2026-04-24' },
  ],
  lessonActivity: [{ id: '2026-04-24:les1', lessonId: 'les1', subjectId: 's1', studyDay: '2026-04-24', readingMs: 60000 }],
  highlights: [
    { id: 'h1', noteId: 'n1', color: 'green', exact: 'Schéma', prefix: '![', suffix: '', start: 2, comment: 'Zeptat se', heading: 'Úvod', createdAt: 9, updatedAt: 9 },
    { id: 'h2', noteId: 'n1', color: 'red', exact: 'staré', prefix: '', suffix: '', start: 0, lost: true, lostIgnored: true, createdAt: 9, updatedAt: 10 },
  ],
  sectionMarks: [{ id: 'm1', noteId: 'n1', slug: '', heading: 'N', index: -1, priority: 'exam', updatedAt: 9 }],
  sectionStates: [{ id: 'ss1', noteId: 'n1', slug: 'organely', heading: 'Organely', index: 0, status: 'known', updatedAt: 9 }],
  mapNodes: [
    { id: 'a:t:t1', subjectId: 's1', origin: 'auto', x: 120, y: 40, updatedAt: 9 },
    { id: 'mn1', subjectId: 's1', origin: 'manual', title: 'Energie', description: 'Co buňka spotřebuje.', topicId: 't1', link: { kind: 'note', noteId: 'n1', slug: 'organely' }, linkId: 'n1', updatedAt: 9 },
  ],
  mapEdges: [{ id: 'me1', subjectId: 's1', origin: 'manual', from: 'a:t:t1', to: 'mn1', type: 'leadsTo', label: 'potřebuje', updatedAt: 9 }],
  mapResults: [{ id: 'mr1', subjectId: 's1', mode: 'assemble', score: 0.5, correct: 1, missing: 1, extra: 0, total: 2, finishedAt: 9, studyDay: '2026-01-01' }],
};

