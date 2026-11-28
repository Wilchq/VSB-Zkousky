import { BackupBanner } from '../components/BackupBanner';
import { PageHeader } from '../components/PageHeader';
import { PageFallback } from '../components/Layout';
import { NoSubjects } from '../components/NoSubjects';
import { SubjectCard } from '../components/SubjectCard';
import { askDeleteSampleData } from '../components/actions';
import { buttonClass } from '../components/styles';
import { useSubjectOverviews } from '../db/hooks';
import { useToday } from '../store/settings';

export default function DashboardPage() {
  const overviews = useSubjectOverviews();
  const today = useToday();

  if (!overviews) return <PageFallback />;

  return (
    <>
      <PageHeader title="Nástěnka" />
      <BackupBanner />
      {overviews.length === 0 ? (
        <NoSubjects />
      ) : (
        <div className="space-y-3">
          {overviews.map((o) => (
            <SubjectCard key={o.subject.id} overview={o} today={today} to={`/subjects/${o.subject.id}`} />
          ))}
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
