import { BackupBanner } from '../components/BackupBanner';
import { PageHeader } from '../components/PageHeader';
import { PageFallback } from '../components/Layout';
import { NoSubjects } from '../components/NoSubjects';
import { SubjectCard } from '../components/SubjectCard';
import { askDeleteSampleData } from '../components/actions';
import { buttonClass } from '../components/styles';
import { Link } from 'react-router-dom';
import { Flame, GraduationCap } from 'lucide-react';
import { useDueSummary, useStreak, useSubjectOverviews } from '../db/hooks';
import { plural, WORDS } from '../lib/plural';
import { useToday } from '../store/settings';

export default function DashboardPage() {
  const overviews = useSubjectOverviews();
  const today = useToday();
  const due = useDueSummary(today);
  const streak = useStreak(today);

  if (!overviews || !due) return <PageFallback />;

  return (
    <>
      <PageHeader
        title="Nástěnka"
        actions={
          streak && streak.current > 0 ? (
            <p className="flex items-center gap-1.5 rounded-full bg-warning/15 px-3 py-1.5 text-sm font-semibold text-warning">
              <Flame size={18} aria-hidden="true" />
              Série: {plural(streak.current, WORDS.day)} v řadě
            </p>
          ) : undefined
        }
      />
      <BackupBanner />
      {overviews.length === 0 ? (
        <NoSubjects />
      ) : (
        <div className="space-y-4">
          <Link
            to="/learn/review"
            className={buttonClass(due.total > 0 ? 'primary' : 'secondary', 'lg', 'w-full flex-col !gap-0 py-3 lg:max-w-md')}
          >
            <span className="flex items-center gap-2 text-lg">
              <GraduationCap size={22} aria-hidden="true" />
              Začít dnešní učení
            </span>
            <span className="text-sm font-medium opacity-90">
              {due.total > 0 ? `${plural(due.total, WORDS.card)} k opakování` : 'Pro dnešek máš hotovo 🎉'}
            </span>
          </Link>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {overviews.map((o) => {
            const d = due.bySubject.get(o.subject.id);
            const count = d ? d.reviews + d.news : 0;
            return (
              <SubjectCard
                key={o.subject.id}
                overview={o}
                today={today}
                to={`/subjects/${o.subject.id}`}
                dueToday={count}
                footer={
                  count > 0 && (
                    <Link to={`/learn/review?subject=${o.subject.id}`} className={buttonClass('secondary', 'sm')}>
                      Učit se
                    </Link>
                  )
                }
              />
            );
          })}
          </div>
          {overviews.some((o) => o.subject.isSample) && (
            <div className="pt-2 text-center">
              <button type="button" className={buttonClass('ghost', 'sm', 'text-muted')} onClick={() => void askDeleteSampleData()}>
                Smazat ukázková data
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
