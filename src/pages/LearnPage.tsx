import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ClipboardCheck, Layers, ListChecks, Play, Trash2 } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { NoSubjects } from '../components/NoSubjects';
import { PageHeader } from '../components/PageHeader';
import { buttonClass, cardClass } from '../components/styles';
import { db } from '../db/db';
import { useActiveSrsRun, useDueSummary, useSubjects } from '../db/hooks';
import { finishSrsRun } from '../db/repo/review';
import { subjectColorStyle } from '../lib/palette';
import { plural, WORDS } from '../lib/plural';
import { confirmDialog } from '../store/dialog';
import { useToday } from '../store/settings';
import { currentTime } from '../components/clock';

export default function LearnPage() {
  const today = useToday();
  const subjects = useSubjects();
  const due = useDueSummary(today);
  const activeRun = useActiveSrsRun(today);
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const highlight = params.get('subject');

  if (!subjects || !due || activeRun === undefined) return <PageFallback />;
  if (subjects.length === 0) {
    return (
      <>
        <PageHeader title="Učit se" />
        <NoSubjects />
      </>
    );
  }

  const activeSubject = activeRun?.subjectId ? subjects.find((s) => s.id === activeRun.subjectId) : undefined;

  async function discard() {
    if (!activeRun) return;
    const ok = await confirmDialog({
      title: 'Zahodit rozpracované sezení?',
      message: 'Hodnocení, která jsi už udělal, zůstanou uložená. Zahodí se jen zbytek fronty.',
      confirmLabel: 'Zahodit',
    });
    if (ok) await finishSrsRun(db, activeRun, currentTime());
  }

  return (
    <>
      <PageHeader title="Učit se" />

      {activeRun && (
        <section className={`${cardClass} mb-5 border-accent p-5`} aria-labelledby="active-run">
          <h2 id="active-run" className="text-lg font-bold">
            Rozpracované opakování
          </h2>
          <p className="mt-1 text-muted">
            {activeSubject ? activeSubject.name : 'Všechny předměty'} · hotovo {activeRun.position} z {activeRun.queue.length}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={buttonClass('primary')} onClick={() => navigate('/learn/review?resume=1')}>
              <Play size={18} aria-hidden="true" />
              Pokračovat
            </button>
            <button type="button" className={buttonClass('secondary')} onClick={() => void discard()}>
              <Trash2 size={18} aria-hidden="true" />
              Zahodit
            </button>
          </div>
        </section>
      )}

      <section aria-labelledby="today-review">
        <h2 id="today-review" className="mb-3 flex items-center gap-2 text-lg font-bold">
          <Layers size={20} aria-hidden="true" />
          Dnešní opakování
        </h2>
        {due.total === 0 ? (
          <EmptyState title="Pro dnešek máš hotovo 🎉">Další karty přijdou zítra.</EmptyState>
        ) : (
          <div className={`${cardClass} divide-y divide-border`}>
            <div className="flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-semibold">Všechny předměty</p>
                <p className="text-sm text-muted">{plural(due.total, WORDS.card)} na dnešek</p>
              </div>
              <Link to="/learn/review" className={buttonClass('primary')}>
                Začít
              </Link>
            </div>
            {subjects.map((s) => {
              const d = due.bySubject.get(s.id) ?? { reviews: 0, news: 0 };
              const count = d.reviews + d.news;
              return (
                <div
                  key={s.id}
                  className={`subject-color flex items-center justify-between gap-3 p-4 ${highlight === s.id ? 'bg-accent-soft' : ''}`}
                  style={subjectColorStyle(s.color)}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="size-3 shrink-0 rounded-full bg-subject" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{s.name}</p>
                      <p className="text-sm text-muted">
                        {count === 0 ? 'Na dnešek hotovo' : `opakování ${d.reviews} · nové ${d.news}`}
                      </p>
                    </div>
                  </div>
                  {count > 0 && (
                    <Link to={`/learn/review?subject=${s.id}`} className={buttonClass(highlight === s.id ? 'primary' : 'secondary', 'sm')}>
                      Učit se ({count})
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2" aria-label="Další režimy">
        <div className={`${cardClass} p-5 opacity-70`}>
          <h2 className="flex items-center gap-2 font-bold">
            <ListChecks size={20} aria-hidden="true" />
            Kvíz
          </h2>
          <p className="mt-1 text-sm text-muted">Procvičení vybraných okruhů bez vlivu na plán opakování. Přibude v dalším milníku.</p>
        </div>
        <div className={`${cardClass} p-5 opacity-70`}>
          <h2 className="flex items-center gap-2 font-bold">
            <ClipboardCheck size={20} aria-hidden="true" />
            Zkušební test
          </h2>
          <p className="mt-1 text-sm text-muted">Simulace zkoušky s časovým limitem a známkou. Přibude v dalším milníku.</p>
        </div>
      </section>
    </>
  );
}
