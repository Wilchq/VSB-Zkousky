import { cardFront } from '../lib/cloze';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { currentTime } from '../components/clock';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { MistakeList } from '../components/practice/MistakeList';
import { ExplainButton } from '../components/reader/ExplainButton';
import { CardQuestionImage } from '../components/images/CardQuestionImage';
import { OptionButton, type OptionState } from '../components/practice/OptionButton';
import { useStudyKeys } from '../components/review/keyboard';
import { buttonClass, cardClass, inputClass } from '../components/styles';
import { db } from '../db/db';
import { finishQuiz, loadQuizRun, saveQuizAnswer, startQuizWithCards } from '../db/repo/practice';
import { percent } from '../lib/duration';
import { CARD_TYPE_LABELS, type Card } from '../lib/model';
import { subjectColorStyle } from '../lib/palette';
import { answerText, correctAnswerText, isChoiceCard, isChoiceCorrect, type PracticeQuestion } from '../lib/practice';
import { isQuizFinished, recordQuizAnswer, type QuizResult, type QuizRunState } from '../lib/practiceRun';
import { toStudyDay } from '../lib/studyDay';
import type { Subject } from '../lib/model';
import { confirmDialog } from '../store/dialog';
import { useSettingsStore } from '../store/settings';

export default function QuizRunPage() {
  const navigate = useNavigate();
  const [run, setRun] = useState<QuizRunState | null | undefined>(undefined);
  const [cards, setCards] = useState<Map<string, Card>>(new Map());
  const [subject, setSubject] = useState<Subject | undefined>();
  const [finished, setFinished] = useState<QuizRunState | null>(null);
  const shownAt = useRef(0);

  async function load() {
    let r = await loadQuizRun(db);
    if (r) {
      const list = (await db.cards.bulkGet(r.questions.map((q) => q.cardId))).filter((c): c is Card => !!c);
      const ids = new Set(list.map((c) => c.id));
      // Karty mohly být mezitím smazány – nezodpovězené vynecháme.
      r = { ...r, questions: [...r.questions.slice(0, r.index), ...r.questions.slice(r.index).filter((q) => ids.has(q.cardId))] };
      setCards(new Map(list.map((c) => [c.id, c])));
      setSubject(await db.subjects.get(r.subjectId));
      if (isQuizFinished(r)) {
        await finishQuiz(db, r, currentTime());
        setFinished(r);
      }
    }
    setRun(r);
  }

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void load();
  }, []);

  const question = run && !isQuizFinished(run) ? run.questions[run.index] : undefined;
  const card = question ? cards.get(question.cardId) : undefined;

  useEffect(() => {
    shownAt.current = currentTime();
  }, [question]);

  async function answer(result: QuizResult) {
    if (!run || !card) return;
    const next = recordQuizAnswer(run, result);
    const now = currentTime();
    await saveQuizAnswer(db, next, card, result.correct, {
      now,
      today: toStudyDay(now, useSettingsStore.getState().settings.dayStartHour),
      durationMs: Math.min(now - shownAt.current, 10 * 60_000),
    });
    if (isQuizFinished(next)) {
      await finishQuiz(db, next, now);
      setFinished(next);
    }
    setRun(next);
  }

  async function exit() {
    const ok = await confirmDialog({
      title: 'Přerušit kvíz?',
      message: 'Postup je uložený, na stránce Učit se můžeš pokračovat.',
      confirmLabel: 'Přerušit',
      cancelLabel: 'Pokračovat v kvízu',
    });
    if (ok) navigate('/learn');
  }

  useStudyKeys((e) => {
    if (e.key === 'Escape' && run && !finished) {
      e.preventDefault();
      void exit();
    }
  });

  if (finished) {
    const wrong = finished.results.filter((r) => !r.correct);
    const correct = finished.results.length - wrong.length;
    return (
      <div className="pt-4 pb-10">
        <h1 className="text-2xl font-bold">Výsledek kvízu</h1>
        <div className={`${cardClass} mt-4 p-5`}>
          <p className="text-4xl font-bold tabular-nums">{percent(correct, finished.results.length)} %</p>
          <p className="mt-1 text-muted">
            Správně {correct} z {finished.results.length}
          </p>
        </div>
        <h2 className="mt-6 mb-3 text-lg font-bold">Chyby</h2>
        <MistakeList mistakes={wrong.map((r) => ({ card: cards.get(r.cardId)!, given: r.given })).filter((m) => m.card)} />
        <div className="mt-6 flex flex-wrap gap-2">
          {wrong.length > 0 && (
            <button
              type="button"
              className={buttonClass('primary', 'lg')}
              onClick={async () => {
                await startQuizWithCards(db, finished.subjectId, wrong.map((r) => r.cardId), currentTime(), Math.random);
                setFinished(null);
                await load();
              }}
            >
              Zopakovat jen chybné ({wrong.length})
            </button>
          )}
          <Link to={`/learn/quiz?subject=${finished.subjectId}`} className={buttonClass('secondary', 'lg')}>
            Nový kvíz
          </Link>
          <Link to="/learn" className={buttonClass('ghost', 'lg')}>
            Hotovo
          </Link>
        </div>
      </div>
    );
  }

  if (run === undefined) return <PageFallback />;
  if (run === null) {
    return (
      <div className="pt-6">
        <EmptyState title="Žádný rozpracovaný kvíz" heading="h1">
          <Link to="/learn/quiz" className={buttonClass('primary', 'md', 'mt-3')}>
            Nový kvíz
          </Link>
        </EmptyState>
      </div>
    );
  }
  if (!question || !card) return <PageFallback />;

  return (
    <div className="subject-color flex min-h-[calc(100dvh-1rem)] flex-col" style={subject ? subjectColorStyle(subject.color) : undefined}>
      <h1 className="sr-only">Kvíz</h1>
      <div className="mb-3 flex items-center gap-2">
        <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => void exit()} aria-label="Přerušit kvíz (Esc)" title="Přerušit kvíz (Esc)">
          <X size={18} aria-hidden="true" />
          Ukončit
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-center text-sm leading-tight">
          <span className="font-semibold tabular-nums">
            Otázka {run.index + 1} / {run.questions.length}
          </span>
          <span className="text-xs text-muted">Kvíz{subject ? ` · ${subject.name}` : ''}</span>
        </div>
        <span className="w-20" aria-hidden="true" />
      </div>
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full bg-subject" style={{ width: `${(run.index / run.questions.length) * 100}%` }} />
      </div>
      <QuizQuestion key={`${card.id}-${run.index}`} card={card} question={question} onDone={(r) => void answer(r)} />
    </div>
  );
}

function QuizQuestion({ card, question, onDone }: { card: Card; question: PracticeQuestion; onDone: (r: QuizResult) => void }) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [revealed, setRevealed] = useState(false);

  const choice = isChoiceCard(card);
  const order = card.type === 'mcq' ? (question.optionOrder ?? card.options.map((_, i) => i)) : [0, 1];
  const labels = card.type === 'mcq' ? order.map((i) => card.options[i]) : ['Pravda', 'Nepravda'];
  const answered = choice ? chosen !== null : revealed;
  const correct = choice && chosen !== null ? isChoiceCorrect(card, order[chosen]) : false;

  function next(selfCorrect?: boolean) {
    if (choice && chosen !== null) {
      onDone({ cardId: card.id, correct, given: answerText(card, { kind: 'choice', index: order[chosen] }) });
    } else if (selfCorrect !== undefined) {
      onDone({ cardId: card.id, correct: selfCorrect, given: text });
    }
  }

  useStudyKeys((e) => {
    const n = Number(e.key);
    if (choice) {
      if (!answered && Number.isInteger(n) && n >= 1 && n <= labels.length) {
        e.preventDefault();
        setChosen(n - 1);
      } else if (answered && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        next();
      }
    } else if (revealed && (e.key === '1' || e.key === '2')) {
      e.preventDefault();
      next(e.key === '1');
    } else if (!revealed && e.key === 'Enter') {
      e.preventDefault();
      setRevealed(true);
    }
  });

  return (
    <div className="flex flex-1 flex-col">
      <div className="subject-accent rounded-2xl border border-border bg-surface p-5 shadow-sm sm:p-7">
        <p className="mb-3 text-xs font-semibold tracking-wide text-muted uppercase">
          {card.type === 'flashcard' ? 'Otevřená otázka' : CARD_TYPE_LABELS[card.type]}
        </p>
        <CardQuestionImage card={card} />
        <Markdown className="text-[22px] leading-snug font-semibold sm:text-2xl">{cardFront(card)}</Markdown>

        {choice ? (
          <div className={`mt-5 grid gap-2 ${card.type === 'truefalse' ? 'grid-cols-2' : ''}`} role="group" aria-label="Možnosti odpovědi">
            {labels.map((label, i) => {
              const isRight = isChoiceCorrect(card, order[i]);
              const state: OptionState = !answered ? 'idle' : isRight ? 'correct' : i === chosen ? 'wrong' : 'other';
              return (
                <OptionButton
                  key={i}
                  number={i + 1}
                  state={state}
                  disabled={answered}
                  center={card.type === 'truefalse'}
                  onClick={() => setChosen(i)}
                >
                  {card.type === 'mcq' ? <Markdown inline>{label}</Markdown> : label}
                </OptionButton>
              );
            })}
          </div>
        ) : (
          <div className="mt-5">
            <label htmlFor="quiz-answer" className="mb-1.5 block text-sm font-semibold">
              Tvoje odpověď
            </label>
            <textarea
              id="quiz-answer"
              rows={3}
              className={inputClass}
              value={text}
              readOnly={revealed}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  setRevealed(true);
                }
              }}
            />
          </div>
        )}

        <div aria-live="assertive">
          {choice && answered && (
            <p className={`mt-4 text-lg font-bold ${correct ? 'text-success' : 'text-danger'}`}>
              {correct ? 'Správně!' : `Špatně – správně je: ${correctAnswerText(card)}`}
            </p>
          )}
          {!choice && revealed && (
            <div className="mt-4 rounded-xl border border-border p-3">
              <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">Správná odpověď</p>
              <Markdown className="text-lg">{correctAnswerText(card)}</Markdown>
            </div>
          )}
        </div>
        {answered && card.explanation && (
          <div className="mt-4 rounded-xl bg-surface-2 p-3 text-[15px]">
            <p className="mb-1 text-xs font-semibold tracking-wide text-muted uppercase">Vysvětlení</p>
            <Markdown>{card.explanation}</Markdown>
          </div>
        )}
        {choice && answered && !correct && <ExplainButton card={card} className="mt-4" />}
      </div>

      <div className="sticky bottom-0 mt-auto bg-bg/95 pt-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:static lg:mt-6 lg:bg-transparent lg:backdrop-blur-none">
        {choice ? (
          answered ? (
            <button type="button" className={buttonClass('primary', 'lg', 'w-full')} onClick={() => next()} autoFocus>
              Další
            </button>
          ) : (
            <p className="py-3 text-center text-sm text-muted">Vyber odpověď (klávesy 1–{labels.length})</p>
          )
        ) : revealed ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-keyshortcuts="2"
              className="min-h-14 rounded-xl border-2 border-rate-again bg-rate-again/10 font-semibold text-rate-again"
              onClick={() => next(false)}
            >
              Neměl jsem pravdu
            </button>
            <button
              type="button"
              aria-keyshortcuts="1"
              className="min-h-14 rounded-xl border-2 border-rate-good bg-rate-good/10 font-semibold text-rate-good"
              onClick={() => next(true)}
            >
              Měl jsem pravdu
            </button>
          </div>
        ) : (
          <button type="button" className={buttonClass('primary', 'lg', 'w-full')} onClick={() => setRevealed(true)}>
            Ukázat správnou odpověď
          </button>
        )}
      </div>
    </div>
  );
}
