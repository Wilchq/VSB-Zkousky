import { Link } from 'react-router-dom';
import { Clock, Play } from 'lucide-react';
import type { LessonView } from '../../db/hooks';
import type { LearningStyle } from '../../lib/model';
import { estimateMinutes } from '../../lib/lesson/estimate';
import { lessonStatus } from '../../lib/lesson/path';
import { plural, WORDS } from '../../lib/plural';
import { Markdown } from '../Markdown';
import { buttonClass } from '../styles';
import { DifficultyDots, LessonStatusLabel, StyleBadge } from '../book/bits';
import { lessonUrl } from '../book/links';
import { SourceText } from '../SourceText';

/** Úvodní stránka lekce: cíl, předpoklady se stavem, návaznosti, čas, obtížnost, zdroj. */
export function LessonIntro({ view, style, onStart }: { view: LessonView; style: LearningStyle; onStart: () => void }) {
  const { lesson, subject, subjectLessons, subjectProgress } = view;
  const byId = new Map(subjectLessons.map((l) => [l.id, l]));
  const related = (ids: string[]) => ids.map((id) => byId.get(id)).filter((l) => !!l);
  const prerequisites = related(lesson.prerequisites);
  const followUps = related(lesson.followUps);

  return (
    <div className="space-y-6">
      <p className="flex flex-wrap items-center gap-x-4 gap-y-2 font-sans text-sm">
        <StyleBadge style={style} />
        <span className="inline-flex items-center gap-1 text-muted">
          <Clock size={14} aria-hidden="true" />
          asi {estimateMinutes(lesson, style)} min · {plural(lesson.pages.length, WORDS.page)}
        </span>
        <DifficultyDots value={lesson.difficulty} />
        {view.topic && <span className="text-muted">Okruh: {view.topic.name}</span>}
      </p>

      {lesson.reason && (
        <div className="text-muted">
          <Markdown>{lesson.reason}</Markdown>
        </div>
      )}

      <section aria-labelledby="goals-title" className="rounded-2xl border border-border bg-surface p-5">
        <h2 id="goals-title" className="font-bold">
          Po této lekci budeš umět
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {lesson.goals.map((g, i) => (
            <li key={i}>
              <Markdown inline>{g}</Markdown>
            </li>
          ))}
        </ul>
      </section>

      {prerequisites.length > 0 && (
        <section aria-labelledby="pre-title">
          <h2 id="pre-title" className="font-bold">
            Předpoklady
          </h2>
          <ul className="mt-2 space-y-1 font-sans text-base">
            {prerequisites.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-x-3">
                <Link to={lessonUrl(subject.id, l.id)} className="font-medium text-accent hover:underline">
                  {l.title}
                </Link>
                <LessonStatusLabel status={lessonStatus(subjectProgress.get(l.id))} />
              </li>
            ))}
          </ul>
          {prerequisites.some((l) => lessonStatus(subjectProgress.get(l.id)) !== 'done') && (
            <p className="mt-2 font-sans text-sm text-muted">Doporučuju je projít dřív, ale číst můžeš i tak.</p>
          )}
        </section>
      )}

      {followUps.length > 0 && (
        <section aria-labelledby="next-title">
          <h2 id="next-title" className="font-bold">
            Kde se to použije dál
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 font-sans text-base">
            {followUps.map((l) => (
              <li key={l.id}>
                <Link to={lessonUrl(subject.id, l.id)} className="text-accent hover:underline">
                  {l.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {lesson.source && <p className="font-sans text-sm text-muted">Zdroj: <SourceText source={lesson.source} /></p>}

      <button type="button" className={buttonClass('primary', 'lg', 'font-sans')} onClick={onStart}>
        <Play size={20} aria-hidden="true" />
        {view.progress?.lastPageId && view.progress.lastPageId !== 'uvod' ? 'Číst od začátku' : 'Začít číst'}
      </button>
    </div>
  );
}
