import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Upload } from 'lucide-react';
import { PageFallback } from '../components/Layout';
import { NoSubjects } from '../components/NoSubjects';
import { PageHeader } from '../components/PageHeader';
import { SubjectCard } from '../components/SubjectCard';
import { SubjectFormDialog } from '../components/SubjectFormDialog';
import { buttonClass } from '../components/styles';
import { useSubjectOverviews } from '../db/hooks';
import { useToday } from '../store/settings';

export default function SubjectsPage() {
  const overviews = useSubjectOverviews();
  const today = useToday();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);

  if (!overviews) return <PageFallback />;

  return (
    <>
      <PageHeader
        title="Předměty"
        actions={
          overviews.length > 0 && (
            <div className="flex gap-2">
              <Link to="/import" className={buttonClass('secondary', 'sm')}>
                <Upload size={16} aria-hidden="true" />
                Importovat
              </Link>
              <button type="button" className={buttonClass('primary', 'sm')} onClick={() => setCreating(true)}>
                <Plus size={16} aria-hidden="true" />
                Nový předmět
              </button>
            </div>
          )
        }
      />
      {overviews.length === 0 ? (
        <NoSubjects />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {overviews.map((o) => (
            <SubjectCard key={o.subject.id} overview={o} today={today} to={`/subjects/${o.subject.id}`} />
          ))}
        </div>
      )}
      <SubjectFormDialog
        open={creating}
        onClose={() => setCreating(false)}
        colorSeed={overviews.length}
        onSaved={(id) => navigate(`/subjects/${id}`)}
      />
    </>
  );
}
