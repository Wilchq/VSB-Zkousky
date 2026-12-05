import { Link } from 'react-router-dom';
import { CheckCircle2, Layers, RotateCcw } from 'lucide-react';
import { db } from '../../db/db';
import type { LessonView } from '../../db/hooks';
import { releaseLessonCards, setLessonCompleted } from '../../db/repo/lessons';
import type { BlockResponse, LearningStyle } from '../../lib/model';
import { orderPath, recommendNext } from '../../lib/lesson/path';
import { lessonResults, scorePercent } from '../../lib/lesson/blocks';
import { formatDuration } from '../../lib/duration';
import { plural, WORDS } from '../../lib/plural';
import { toast } from '../../store/toast';
import { currentTime } from '../clock';
import { Markdown } from '../Markdown';
import { buttonClass } from '../styles';
import { lessonUrl } from '../book/links';

const OUTCOME_LABEL = { wrong: 'špatně', partial: 'částečně', correct: 'správně', done: 'hotovo' } as const;

interface LessonEndProps {
  view: LessonView;
  style: LearningStyle;
  cardCount: number;
  responses: ReadonlyMap<string, BlockResponse>;
  onGo: (pageNumber: number) => void;
  mode: 'page' | 'dialog';
}

/** Stránka „Konec lekce“: shrnutí, „Projdi si znovu“, dokončení, karty a další lekce (zadání v3, sekce 5.6). */
export function LessonEnd({ view, style, cardCount, responses, onGo, mode }: LessonEndProps) {
  const { lesson, subject, progress } = view;
  const done = progress?.completedAt !== undefined;
  const released = progress?.cardsReleasedAt !== undefined;
  const results = lessonResults(lesson.pages, responses);
  const score = scorePercent(results.score);
  const ownWordsTotal = results.ownWords.ano + results.ownWords.castecne + results.ownWords.ne;
  const tasksTotal = results.tasks.ano + results.tasks.castecne + results.tasks.ne;
  const canRelease = cardCount > 0 && !released;

  const path = orderPath(view.subjectLessons, new Map(view.subjectTopics.map((t) => [t.id, t.order])));
  // Další lekce, jako by tahle už byla hotová.
  const assumed = new Map(view.subjectProgress);
  assumed.set(lesson.id, { ...(progress ?? { lessonId: lesson.id, subjectId: subject.id, startedAt: 1, lastOpenedAt: 0, readingMs: 0 }), completedAt: 1 });
  const next = recommendNext(path, assumed);

  async function complete(value: boolean, release = false) {
    await setLessonCompleted(db, lesson, value, currentTime(), release);
    if (!value) toast('Lekce je zase nedokončená.', 'success');
    else toast(release ? `Lekce je dokončená, karty jsou v opakování (${cardCount}).` : 'Lekce je dokončená.', 'success');
  }
  async function release() {
    await releaseLessonCards(db, lesson, currentTime());
    toast(`Karty lekce jsou v opakování (${cardCount}).`, 'success');
  }

  const releaseButton = (variant: 'primary' | 'secondary') => (
    <button type="button" className={buttonClass(variant, 'lg')} onClick={() => void release()}>
      <Layers size={20} aria-hidden="true" />
      Zařadit karty do opakování
    </button>
  );

  let actions: React.ReactNode;
  if (done) {
    actions = (
      <>
        {canRelease && releaseButton('primary')}
        <button type="button" className={buttonClass('ghost', 'md')} onClick={() => void complete(false)}>
          <RotateCcw size={18} aria-hidden="true" />
          Označit jako nedokončené
        </button>
      </>
    );
  } else if (style === 'pamet' && canRelease) {
    actions = (
      <button type="button" className={buttonClass('primary', 'lg')} onClick={() => void complete(true, true)}>
        <CheckCircle2 size={20} aria-hidden="true" />
        Dokončit a zařadit karty do opakování
      </button>
    );
  } else {
    actions = (
      <>
        <button type="button" className={buttonClass('primary', 'lg')} onClick={() => void complete(true)}>
          <CheckCircle2 size={20} aria-hidden="true" />
          Dokončit lekci
        </button>
        {canRelease && releaseButton(style === 'mix' ? 'primary' : 'secondary')}
      </>
    );
  }

  return (
    <div className="space-y-6">
      {done ? (
        <p className="flex items-center gap-2 text-xl font-bold text-success" role="status">
          <CheckCircle2 size={26} aria-hidden="true" />
          Lekce dokončena
        </p>
      ) : (
        <p>Jsi na konci lekce. Projdi si ještě jednou, co teď umíš:</p>
      )}

      <ul className="list-disc space-y-1 pl-5">
        {lesson.goals.map((g, i) => (
          <li key={i}>
            <Markdown inline>{g}</Markdown>
          </li>
        ))}
      </ul>

      <dl className="grid gap-x-6 gap-y-1 font-sans text-base sm:grid-cols-[auto_1fr]">
        <dt className="text-muted">Čas čtení</dt>
        <dd>{formatDuration(progress?.readingMs ?? 0)}</dd>
        {results.checks.total > 0 && (
          <>
            <dt className="text-muted">Zkontroluj se</dt>
            <dd>
              <span className="font-semibold tabular-nums">
                {results.checks.correct} / {results.checks.total}
              </span>
              {results.checks.answered < results.checks.total && <span className="text-muted"> · bez odpovědi {results.checks.total - results.checks.answered}</span>}
            </dd>
          </>
        )}
        {ownWordsTotal > 0 && (
          <>
            <dt className="text-muted">Vysvětli vlastními slovy</dt>
            <dd>
              rozumím {results.ownWords.ano} · částečně {results.ownWords.castecne} · ještě ne {results.ownWords.ne}
            </dd>
          </>
        )}
        {tasksTotal > 0 && (
          <>
            <dt className="text-muted">Úkoly</dt>
            <dd>
              zvládnuto {results.tasks.ano} · částečně {results.tasks.castecne} · ne {results.tasks.ne}
            </dd>
          </>
        )}
        {score !== null && (
          <>
            <dt className="text-muted">Skóre lekce</dt>
            <dd className="font-semibold tabular-nums">{score} %</dd>
          </>
        )}
      </dl>

      {results.revisit.length > 0 && (
        <section aria-labelledby="revisit-title" className="font-sans text-base">
          <h2 id="revisit-title" className="mb-2 font-bold">
            Projdi si znovu
          </h2>
          <ul className="space-y-1">
            {results.revisit.map((r) => (
              <li key={r.blockKey}>
                <button type="button" className="text-left text-accent underline-offset-2 hover:underline" onClick={() => onGo(r.pageIndex + 2)}>
                  stránka {r.pageIndex + 2} – <Markdown inline>{r.question}</Markdown>
                </button>
                <span className="text-sm text-muted"> ({OUTCOME_LABEL[r.outcome]})</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {cardCount > 0 && (
        <p className="font-sans text-base">
          {released ? (
            <>
              Karty jsou v opakování ({cardCount}).{' '}
              <Link to={`/subjects/${subject.id}/topics/${lesson.topicId}?tab=cards`} className="font-medium text-accent hover:underline">
                Karty okruhu
              </Link>
            </>
          ) : (
            <>K lekci patří {plural(cardCount, WORDS.card)}. Zařadit je do opakování?</>
          )}
        </p>
      )}
      {style === 'pamet' && cardCount > 0 && <p className="font-sans text-base">U tohoto předmětu je hlavní práce v opakování.</p>}

      <div className="flex flex-wrap gap-3 font-sans">{actions}</div>

      <div className="flex flex-wrap gap-3 border-t border-border pt-6 font-sans">
        {next && next.lesson.id !== lesson.id && (
          <Link to={lessonUrl(subject.id, next.lesson.id)} className={buttonClass(done ? 'primary' : 'secondary', 'md')}>
            Další lekce: {next.lesson.title}
          </Link>
        )}
        {mode === 'page' && (
          <Link to={`/book/${subject.id}`} className={buttonClass('secondary', 'md')}>
            Zpět na cestu učení
          </Link>
        )}
      </div>
    </div>
  );
}
