import { cardFront } from '../lib/cloze';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Undo2, X } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { ReviewCard } from '../components/review/ReviewCard';
import { ExplainButton } from '../components/reader/ExplainButton';
import { useStudyKeys } from '../components/review/keyboard';
import { buttonClass, cardClass } from '../components/styles';
import { currentTime } from '../components/clock';
import { db } from '../db/db';
import { answerSrsCard, finishSrsRun, loadDailyQueue, loadSrsRun, saveSrsRun, undoSrsAnswer } from '../db/repo/review';
import { formatDuration, percent } from '../lib/duration';
import type { Card, Rating, Subject } from '../lib/model';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import { previewIntervals } from '../lib/srs';
import { createRun, currentCardId, isFinished, pruneRun, remaining, type SrsRunState } from '../lib/srsSession';
import { toStudyDay } from '../lib/studyDay';
import { confirmDialog } from '../store/dialog';
import { useSettingsStore, useToday } from '../store/settings';
import { toast } from '../store/toast';

interface Loaded {
  run: SrsRunState;
  cards: Map<string, Card>;
  topicSubject: Map<string, Subject>;
}

interface Summary {
  reviewed: number;
  correct: number;
  durationMs: number;
  leftToday: number;
}

async function loadCards(ids: string[]): Promise<Pick<Loaded, 'cards' | 'topicSubject'>> {
  const unique = [...new Set(ids)];
  const cards = (await db.cards.bulkGet(unique)).filter((c): c is Card => !!c);
  const [topics, subjects] = await Promise.all([db.topics.toArray(), db.subjects.toArray()]);
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const topicSubject = new Map<string, Subject>();
  for (const t of topics) {
    const s = subjectById.get(t.subjectId);
    if (s) topicSubject.set(t.id, s);
  }
  return { cards: new Map(cards.map((c) => [c.id, c])), topicSubject };
}

export default function ReviewPage() {
  const [params] = useSearchParams();
  const subjectParam = params.get('subject') ?? undefined;
  const resume = params.get('resume') === '1';
  const navigate = useNavigate();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [empty, setEmpty] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);
  // Kartička ohodnocená „Znovu“ s vazbou na lekci → nabídka „Vysvětlit znovu“ (zadání v3, sekce 7.4).
  const [explainCard, setExplainCard] = useState<Card | null>(null);
  const today = useToday();
  const shownAt = useRef(0);
  const startedRef = useRef(false);

  const finish = useCallback(async (run: SrsRunState) => {
    const now = Date.now();
    await finishSrsRun(db, run, now);
    const settings = useSettingsStore.getState().settings;
    const q = await loadDailyQueue(db, settings, toStudyDay(now, settings.dayStartHour), run.subjectId);
    setSummary({ reviewed: run.reviewed, correct: run.correct, durationMs: now - run.startedAt, leftToday: q.reviews.length + q.news.length });
  }, []);

  // Start: pokračovat v rozpracovaném sezení, nebo sestavit novou frontu.
  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;
    (async () => {
      await useSettingsStore.getState().loadedPromise;
      const settings = useSettingsStore.getState().settings;
      const now = Date.now();
      const today = toStudyDay(now, settings.dayStartHour);
      const existing = await loadSrsRun(db);
      let run: SrsRunState | null = null;
      if (existing && existing.studyDay === today && (resume || existing.subjectId === subjectParam)) {
        run = existing;
      } else {
        if (existing) await finishSrsRun(db, existing, now);
        const q = await loadDailyQueue(db, settings, today, subjectParam);
        const queue = [...q.reviews, ...q.news];
        if (queue.length === 0) {
          setEmpty(true);
          return;
        }
        run = createRun(queue, today, now, subjectParam);
        await saveSrsRun(db, run, now);
      }
      const data = await loadCards(run.queue);
      run = pruneRun(run, new Set(data.cards.keys()));
      if (isFinished(run)) {
        await finish(run);
        return;
      }
      setLoaded({ run, ...data });
    })();
  }, [resume, subjectParam, finish]);

  const run = loaded?.run;
  const cardId = run ? currentCardId(run) : undefined;
  const card = cardId ? loaded?.cards.get(cardId) : undefined;
  const subject = card ? loaded?.topicSubject.get(card.topicId) : undefined;
  const reviewState = useLiveQuery(async () => (cardId ? ((await db.reviewStates.get(cardId)) ?? null) : null), [cardId, run?.position]);

  useEffect(() => {
    shownAt.current = Date.now();
  }, [cardId, run?.position]);

  async function rate(rating: Rating) {
    if (!loaded || !card || busy) return;
    setBusy(true);
    try {
      const now = currentTime();
      const settings = useSettingsStore.getState().settings;
      const next = await answerSrsCard(db, loaded.run, {
        card,
        rating,
        now,
        today: toStudyDay(now, settings.dayStartHour),
        durationMs: Math.min(now - shownAt.current, 10 * 60_000),
      });
      setExplainCard(rating === 1 && card.lessonId && (card.type === 'flashcard' || card.type === 'open' || card.type === 'cloze') ? card : null);
      if (isFinished(next)) await finish(next);
      else setLoaded({ ...loaded, run: next });
    } catch (e) {
      toast(`Hodnocení se nepodařilo uložit: ${e instanceof Error ? e.message : String(e)}`, 'error');
    } finally {
      setBusy(false);
    }
  }

  async function undo() {
    if (!loaded || busy) return;
    setBusy(true);
    try {
      const prev = await undoSrsAnswer(db, loaded.run, Date.now());
      if (prev) {
        setLoaded({ ...loaded, run: prev });
        toast('Poslední hodnocení bylo vráceno.', 'info');
      }
    } finally {
      setBusy(false);
    }
  }

  async function exit() {
    const ok = await confirmDialog({
      title: 'Ukončit sezení?',
      message: 'Postup je uložený. Na stránce Učit se můžeš kdykoli pokračovat.',
      confirmLabel: 'Ukončit',
      cancelLabel: 'Pokračovat v učení',
    });
    if (ok) navigate('/learn');
  }

  useStudyKeys((e) => {
    if (e.key === 'Escape' && loaded && !summary) {
      e.preventDefault();
      void exit();
    }
  });

  if (empty) {
    return (
      <div className="pt-6">
        <EmptyState title="Pro dnešek máš hotovo 🎉" heading="h1">
          <p>Další karty přijdou zítra. Mezitím si můžeš udělat kvíz nebo zkušební test.</p>
          <Link to="/" className={buttonClass('primary', 'md', 'mt-4')}>
            Zpět na nástěnku
          </Link>
        </EmptyState>
      </div>
    );
  }

  if (summary) {
    return (
      <div className="pt-6">
        <h1 className="mb-4 text-2xl font-bold">Sezení dokončeno 🎉</h1>
        <div className={`${cardClass} grid grid-cols-2 gap-4 p-5 sm:grid-cols-4`}>
          <Stat label="Karet" value={String(summary.reviewed)} />
          <Stat label="Úspěšnost" value={`${percent(summary.correct, summary.reviewed)} %`} />
          <Stat label="Čas" value={formatDuration(summary.durationMs)} />
          <Stat label="Zbývá na dnešek" value={String(summary.leftToday)} />
        </div>
        <p className="mt-3 text-muted">
          {summary.leftToday === 0 ? 'Pro dnešek máš hotovo. Další karty přijdou zítra.' : `Na dnešek zbývá ještě ${plural(summary.leftToday, WORDS.card)}.`}
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {summary.leftToday > 0 && (
            <button type="button" className={buttonClass('primary', 'lg')} onClick={() => window.location.reload()}>
              Pokračovat dalšími
            </button>
          )}
          <Link to="/" className={buttonClass(summary.leftToday > 0 ? 'secondary' : 'primary', 'lg')}>
            Zpět na nástěnku
          </Link>
        </div>
      </div>
    );
  }

  if (!loaded || !run || !card || reviewState === undefined) return <PageFallback />;

  // Náhled závisí jen na dnešním dni (čas se ukládá jen jako lastReviewedAt).
  const preview = previewIntervals(card.id, reviewState ?? undefined, 0, today, subject?.examDate);
  const total = run.queue.length;

  return (
    <div className="subject-color flex min-h-[calc(100dvh-1rem)] flex-col" style={subject ? subjectColorStyle(subject.color) : undefined}>
      <h1 className="sr-only">Opakování karet</h1>
      <div className="mb-3 flex items-center gap-2">
        <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => void exit()} aria-label="Ukončit sezení (Esc)" title="Ukončit sezení (Esc)">
          <X size={18} aria-hidden="true" />
          Ukončit
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-center text-sm leading-tight">
          <span className="font-semibold whitespace-nowrap tabular-nums">
            {run.position + 1} / {total}
          </span>
          {subject && <span className="max-w-full truncate text-xs text-muted">{subject.name}</span>}
        </div>
        <button
          type="button"
          className={buttonClass('ghost', 'sm')}
          onClick={() => void undo()}
          disabled={run.history.length === 0 || busy}
          aria-label="Vrátit poslední hodnocení" title="Vrátit poslední hodnocení"
        >
          <Undo2 size={18} aria-hidden="true" />
          Zpět
        </button>
      </div>
      <div
        className="mb-4 h-1.5 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label="Průběh sezení"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={run.position}
      >
        <div className="h-full rounded-full bg-subject transition-[width]" style={{ width: `${(run.position / total) * 100}%` }} />
      </div>
      <p className="sr-only" aria-live="polite">
        Karta {run.position + 1} z {total}, zbývá {remaining(run)}.
      </p>
      {explainCard && (
        <div className="mb-3 flex w-full flex-wrap items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm">
          <span className="min-w-0 flex-1 truncate text-muted">
            Předchozí karta nešla? <span className="sr-only">{cardFront(explainCard)}</span>
          </span>
          <ExplainButton card={explainCard} />
          <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => setExplainCard(null)} title="Skrýt" aria-label="Skrýt nabídku vysvětlení">
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
      <ReviewCard key={`${card.id}-${run.position}`} card={card} preview={preview} onRate={(r) => void rate(r)} busy={busy} />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-muted">{label}</p>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
    </div>
  );
}
