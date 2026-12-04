import { cardFront } from '../lib/cloze';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Flag, LayoutGrid, Timer, X } from 'lucide-react';
import { currentTime } from '../components/clock';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { Modal } from '../components/Modal';
import { MistakeList } from '../components/practice/MistakeList';
import { CardQuestionImage } from '../components/images/CardQuestionImage';
import { OptionButton } from '../components/practice/OptionButton';
import { useNow } from '../components/practice/useNow';
import { buttonClass, cardClass, inputClass } from '../components/styles';
import { db } from '../db/db';
import { EXAM_RUN_ID, finishExam, loadExamRun, saveRun } from '../db/repo/practice';
import { formatDuration } from '../lib/duration';
import { CARD_TYPE_LABELS, type Card, type ExamAttempt, type Subject, type Topic } from '../lib/model';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import {
  answerText,
  correctAnswerText,
  formatClock,
  isAnswered,
  needsSelfEval,
  remainingMs,
  scoreByTopic,
  scoreQuestions,
  timerAnnouncement,
  type PracticeAnswer,
} from '../lib/practice';
import { goTo, setExamAnswer, setSelfEval, submitExamRun, toggleFlag, type ExamRunState } from '../lib/practiceRun';
import { toStudyDay } from '../lib/studyDay';
import { confirmDialog } from '../store/dialog';
import { useSettingsStore } from '../store/settings';
import { toast } from '../store/toast';

interface Context {
  cards: Map<string, Card>;
  subject?: Subject;
  topics: Map<string, Topic>;
}

export default function ExamRunPage() {
  const navigate = useNavigate();
  const [run, setRunState] = useState<ExamRunState | null | undefined>(undefined);
  const [ctx, setCtx] = useState<Context | null>(null);
  const [result, setResult] = useState<{ attempt: ExamAttempt; run: ExamRunState } | null>(null);
  const [overview, setOverview] = useState(false);
  const now = useNow(1000);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const r = await loadExamRun(db);
      if (r) {
        const cards = (await db.cards.bulkGet(r.questions.map((q) => q.cardId))).filter((c): c is Card => !!c);
        const topics = await db.topics.where('subjectId').equals(r.subjectId).toArray();
        setCtx({ cards: new Map(cards.map((c) => [c.id, c])), subject: await db.subjects.get(r.subjectId), topics: new Map(topics.map((t) => [t.id, t])) });
      }
      setRunState(r);
    })();
  }, []);

  function update(next: ExamRunState) {
    setRunState(next);
    void saveRun(db, EXAM_RUN_ID, next, currentTime());
  }

  async function complete(final: ExamRunState) {
    if (!ctx) return;
    const t = currentTime();
    const settings = useSettingsStore.getState().settings;
    const attempt = await finishExam(db, final, ctx.cards, settings.gradeScale, t, toStudyDay(t, settings.dayStartHour));
    setResult({ attempt, run: final });
  }

  /** Odevzdání → vlastní vyhodnocení otevřených otázek (pokud nějaké jsou) → výsledek. */
  async function submit(next: ExamRunState) {
    if (!ctx) return;
    const submitted = submitExamRun(next, currentTime());
    const pending = submitted.questions.some((q, i) => {
      const card = ctx.cards.get(q.cardId);
      return card && needsSelfEval(card, submitted.answers[i] ?? undefined);
    });
    if (pending) update(submitted);
    else {
      setRunState(submitted);
      await complete(submitted);
    }
  }

  // Automatické odevzdání po vypršení času (i po návratu z uspání).
  const timeUp = run?.phase === 'answering' && remainingMs(run.deadline, now) <= 0;
  const autoSubmitted = useRef(false);
  useEffect(() => {
    if (timeUp && run && ctx && !autoSubmitted.current) {
      autoSubmitted.current = true;
      toast('Čas vypršel – test byl automaticky odevzdán.', 'info');
      void submit(run);
    }
  });

  async function askSubmit() {
    if (!run || !ctx) return;
    const unanswered = run.answers.filter((a) => !isAnswered(a ?? undefined)).length;
    const flagged = run.flagged.filter(Boolean).length;
    const warnings = [
      unanswered > 0 ? `Nezodpovězeno: ${plural(unanswered, WORDS.question)} (počítají se jako špatně).` : '',
      flagged > 0 ? `Označeno „vrátit se“: ${plural(flagged, WORDS.question)}.` : '',
    ].filter(Boolean);
    const ok = await confirmDialog({
      title: 'Odevzdat test?',
      message: warnings.length ? warnings.join('\n') : 'Všechny otázky jsou zodpovězené.',
      confirmLabel: 'Odevzdat',
      cancelLabel: 'Zpět k testu',
      danger: unanswered > 0,
    });
    if (ok) await submit(run);
  }

  async function leave() {
    const ok = await confirmDialog({
      title: 'Opustit test?',
      message: 'Test zůstane rozpracovaný a čas běží dál. Pokračovat můžeš na stránce Učit se.',
      confirmLabel: 'Opustit',
      cancelLabel: 'Zůstat',
    });
    if (ok) navigate('/learn');
  }

  if (result && ctx) return <ExamResult attempt={result.attempt} run={result.run} ctx={ctx} />;
  if (run === undefined || (run && !ctx)) return <PageFallback />;
  if (run === null || !ctx) {
    return (
      <div className="pt-6">
        <EmptyState title="Žádný rozpracovaný test" heading="h1">
          <Link to="/learn/exam" className={buttonClass('primary', 'md', 'mt-3')}>
            Nový zkušební test
          </Link>
        </EmptyState>
      </div>
    );
  }

  if (run.phase === 'selfEval') return <SelfEval run={run} ctx={ctx} onChange={update} onDone={(r) => void complete(r)} />;

  const remaining = remainingMs(run.deadline, now);
  const q = run.questions[run.current];
  const card = ctx.cards.get(q.cardId);
  const answeredCount = run.answers.filter((a) => isAnswered(a ?? undefined)).length;

  return (
    <div className="subject-color flex min-h-[calc(100dvh-1rem)] flex-col pb-4" style={ctx.subject ? subjectColorStyle(ctx.subject.color) : undefined}>
      <h1 className="sr-only">Zkušební test</h1>
      <div className="sticky top-0 z-10 -mx-4 mb-3 flex items-center gap-2 bg-bg/95 px-4 py-2 backdrop-blur">
        <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => void leave()} aria-label="Opustit test" title="Opustit test">
          <X size={18} aria-hidden="true" />
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-center leading-tight">
          <span className={`flex items-center gap-1.5 text-lg font-bold tabular-nums ${remaining < 60_000 ? 'text-danger' : ''}`}>
            <Timer size={18} aria-hidden="true" />
            <span aria-hidden="true">{formatClock(remaining)}</span>
          </span>
          <span className="text-xs text-muted">
            Zodpovězeno {answeredCount} / {run.questions.length}
          </span>
        </div>
        <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => setOverview(true)} aria-label="Přehled otázek" title="Přehled otázek">
          <LayoutGrid size={18} aria-hidden="true" />
        </button>
        <button type="button" className={buttonClass('primary', 'sm')} onClick={() => void askSubmit()}>
          Odevzdat
        </button>
      </div>
      {/* Ohlašování času po minutách a v poslední minutě – ne každou sekundu. */}
      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {timerAnnouncement(remaining)}
      </p>

      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-semibold">
          Otázka {run.current + 1} z {run.questions.length}
        </span>
        <button
          type="button"
          aria-pressed={run.flagged[run.current]}
          onClick={() => update(toggleFlag(run, run.current))}
          className={`inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3 font-medium ${run.flagged[run.current] ? 'bg-warning/15 text-warning' : 'text-muted hover:bg-surface-2'}`}
        >
          <Flag size={16} aria-hidden="true" className={run.flagged[run.current] ? 'fill-current' : ''} />
          Vrátit se
        </button>
      </div>

      {card ? (
        <ExamQuestion
          key={run.current}
          card={card}
          order={q.optionOrder}
          answer={run.answers[run.current] ?? undefined}
          onAnswer={(a) => update(setExamAnswer(run, run.current, a))}
        />
      ) : (
        <p className="text-muted">Karta byla smazána.</p>
      )}

      <div className="mt-auto grid grid-cols-2 gap-2 pt-5">
        <button type="button" className={buttonClass('secondary', 'lg')} disabled={run.current === 0} onClick={() => update(goTo(run, run.current - 1))}>
          <ChevronLeft size={20} aria-hidden="true" />
          Předchozí
        </button>
        {run.current < run.questions.length - 1 ? (
          <button type="button" className={buttonClass('secondary', 'lg')} onClick={() => update(goTo(run, run.current + 1))}>
            Další
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        ) : (
          <button type="button" className={buttonClass('primary', 'lg')} onClick={() => void askSubmit()}>
            Odevzdat
          </button>
        )}
      </div>

      <Modal open={overview} title="Přehled otázek" onClose={() => setOverview(false)}>
        <p className="mb-3 text-sm text-muted">
          Zodpovězeno {answeredCount} z {run.questions.length} · označeno {run.flagged.filter(Boolean).length}
        </p>
        <div className="grid grid-cols-5 gap-2">
          {run.questions.map((_, i) => {
            const answered = isAnswered(run.answers[i] ?? undefined);
            const flagged = run.flagged[i];
            return (
              <button
                key={i}
                type="button"
                onClick={() => {
                  update(goTo(run, i));
                  setOverview(false);
                }}
                aria-label={`Otázka ${i + 1}${answered ? ', zodpovězená' : ', nezodpovězená'}${flagged ? ', označená' : ''}`}
                aria-current={i === run.current ? 'step' : undefined}
                className={`relative grid min-h-12 place-items-center rounded-xl border-2 font-semibold tabular-nums ${
                  answered ? 'border-accent bg-accent-soft text-accent' : 'border-border'
                } ${i === run.current ? 'ring-2 ring-text ring-offset-2 ring-offset-surface' : ''}`}
              >
                {i + 1}
                {flagged && <Flag size={12} className="absolute top-1 right-1 fill-current text-warning" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <span>
            <span className="mr-1 inline-block size-3 rounded border-2 border-accent bg-accent-soft align-middle" /> zodpovězená
          </span>
          <span>
            <span className="mr-1 inline-block size-3 rounded border-2 border-border align-middle" /> nezodpovězená
          </span>
          <span>
            <Flag size={12} className="mr-1 inline fill-current text-warning" aria-hidden="true" /> vrátit se
          </span>
        </div>
      </Modal>
    </div>
  );
}

function ExamQuestion({
  card,
  order,
  answer,
  onAnswer,
}: {
  card: Card;
  order?: number[];
  answer?: PracticeAnswer;
  onAnswer: (a: PracticeAnswer | null) => void;
}) {
  const optionOrder = card.type === 'mcq' ? (order ?? card.options.map((_, i) => i)) : [0, 1];
  const selected = answer?.kind === 'choice' ? answer.index : null;
  const [text, setText] = useState(answer?.kind === 'text' ? answer.text : '');

  return (
    <div className="subject-accent rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
      <p className="mb-3 text-xs font-semibold tracking-wide text-muted uppercase">
        {card.type === 'flashcard' ? 'Otevřená otázka' : CARD_TYPE_LABELS[card.type]}
      </p>
      <CardQuestionImage card={card} />
      <Markdown className="text-[22px] leading-snug font-semibold sm:text-2xl">{cardFront(card)}</Markdown>
      {card.type === 'mcq' || card.type === 'truefalse' ? (
        <div role="radiogroup" aria-label="Možnosti odpovědi" className={`mt-5 grid gap-2 ${card.type === 'truefalse' ? 'grid-cols-2' : ''}`}>
          {optionOrder.map((origIndex, i) => (
            <OptionButton
              key={i}
              role="radio"
              number={card.type === 'mcq' ? i + 1 : undefined}
              center={card.type === 'truefalse'}
              state={selected === origIndex ? 'selected' : 'idle'}
              onClick={() => onAnswer(selected === origIndex ? null : { kind: 'choice', index: origIndex })}
            >
              {card.type === 'mcq' ? <Markdown inline>{card.options[origIndex]}</Markdown> : origIndex === 0 ? 'Pravda' : 'Nepravda'}
            </OptionButton>
          ))}
        </div>
      ) : (
        <div className="mt-5">
          <label htmlFor="exam-answer" className="mb-1.5 block text-sm font-semibold">
            Tvoje odpověď
          </label>
          <textarea
            id="exam-answer"
            rows={5}
            className={inputClass}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              onAnswer(e.target.value.trim() ? { kind: 'text', text: e.target.value } : null);
            }}
          />
          <p className="mt-1 text-xs text-muted">Po odevzdání svou odpověď porovnáš se správnou a sám ji vyhodnotíš.</p>
        </div>
      )}
    </div>
  );
}

function SelfEval({ run, ctx, onChange, onDone }: { run: ExamRunState; ctx: Context; onChange: (r: ExamRunState) => void; onDone: (r: ExamRunState) => void }) {
  const items = run.questions
    .map((q, i) => ({ i, card: ctx.cards.get(q.cardId), answer: run.answers[i] ?? undefined }))
    .filter((x): x is { i: number; card: Card; answer: PracticeAnswer | undefined } => !!x.card && needsSelfEval(x.card, x.answer));
  const done = items.every((x) => run.selfEval[x.i] !== null);

  return (
    <div className="pt-4 pb-10">
      <h1 className="text-2xl font-bold">Vyhodnoť otevřené otázky</h1>
      <p className="mt-1 text-muted">Porovnej svou odpověď se správnou a rozhodni, jestli platí. Pak uvidíš výsledek testu.</p>
      <ol className="mt-5 space-y-4">
        {items.map(({ i, card, answer }) => (
          <li key={i} className={`${cardClass} p-4`}>
            <p className="text-xs font-semibold text-muted">Otázka {i + 1}</p>
            <Markdown className="font-semibold">{cardFront(card)}</Markdown>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">Tvoje odpověď</p>
                <p className="whitespace-pre-wrap">{answerText(card, answer)}</p>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">Správná odpověď</p>
                <Markdown>{correctAnswerText(card)}</Markdown>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label={`Vyhodnocení otázky ${i + 1}`}>
              {[false, true].map((v) => (
                <button
                  key={String(v)}
                  type="button"
                  role="radio"
                  aria-checked={run.selfEval[i] === v}
                  onClick={() => onChange(setSelfEval(run, i, v))}
                  className={`min-h-12 rounded-xl border-2 font-semibold ${
                    run.selfEval[i] === v
                      ? v
                        ? 'border-rate-good bg-rate-good/15 text-rate-good'
                        : 'border-rate-again bg-rate-again/15 text-rate-again'
                      : 'border-border'
                  }`}
                >
                  {v ? 'Správně' : 'Špatně'}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <button type="button" className={buttonClass('primary', 'lg', 'mt-6 w-full sm:w-auto')} disabled={!done} onClick={() => onDone(run)}>
        Zobrazit výsledek
      </button>
      {!done && <p className="mt-2 text-sm text-muted">Nejdřív vyhodnoť všechny otázky.</p>}
    </div>
  );
}

function ExamResult({ attempt, run, ctx }: { attempt: ExamAttempt; run: ExamRunState; ctx: Context }) {
  const { results } = scoreQuestions(run.questions, ctx.cards, run.answers.map((a) => a ?? undefined), run.selfEval.map((s) => s ?? undefined));
  const byTopic = scoreByTopic(results);
  const mistakes = run.questions
    .map((q, i) => ({ card: ctx.cards.get(q.cardId), answer: run.answers[i] ?? undefined, correct: results[i]?.correct }))
    .filter((m): m is { card: Card; answer: PracticeAnswer | undefined; correct: boolean } => !!m.card && m.correct === false)
    .map((m) => ({ card: m.card, given: answerText(m.card, m.answer) }));

  return (
    <div className="subject-color pt-4 pb-10" style={ctx.subject ? subjectColorStyle(ctx.subject.color) : undefined}>
      <h1 className="text-2xl font-bold">Výsledek testu</h1>
      <div className={`${cardClass} subject-accent mt-4 flex flex-wrap items-center gap-6 p-5`}>
        <div>
          <p className="text-sm text-muted">Známka</p>
          <p className="text-5xl font-bold">{attempt.grade}</p>
        </div>
        <div>
          <p className="text-sm text-muted">Úspěšnost</p>
          <p className="text-3xl font-bold tabular-nums">{attempt.percent} %</p>
          <p className="text-sm text-muted">
            {attempt.correctCount} z {attempt.questionCount} správně · {formatDuration(attempt.finishedAt - attempt.startedAt)}
          </p>
        </div>
      </div>

      <h2 className="mt-6 mb-3 text-lg font-bold">Úspěšnost po okruzích</h2>
      <ul className={`${cardClass} divide-y divide-border`}>
        {byTopic.map((t) => (
          <li key={t.topicId} className="flex items-center justify-between gap-3 px-4 py-3">
            <span className="min-w-0 truncate">{ctx.topics.get(t.topicId)?.name ?? 'Okruh'}</span>
            <span className="shrink-0 font-semibold tabular-nums">
              {t.percent} % <span className="text-sm font-normal text-muted">({t.correct}/{t.total})</span>
            </span>
          </li>
        ))}
      </ul>

      <h2 className="mt-6 mb-3 text-lg font-bold">Chyby</h2>
      <MistakeList mistakes={mistakes} />

      <div className="mt-6 flex flex-wrap gap-2">
        <Link to={`/learn/exam?subject=${attempt.subjectId}`} className={buttonClass('primary', 'lg')}>
          Nový test
        </Link>
        <Link to={`/subjects/${attempt.subjectId}`} className={buttonClass('secondary', 'lg')}>
          Historie testů
        </Link>
        <Link to="/learn" className={buttonClass('ghost', 'lg')}>
          Hotovo
        </Link>
      </div>
    </div>
  );
}
