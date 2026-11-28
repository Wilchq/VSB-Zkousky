import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Sparkles, Upload } from 'lucide-react';
import { loadSample } from './actions';
import { EmptyState } from './EmptyState';
import { SubjectFormDialog } from './SubjectFormDialog';
import { buttonClass } from './styles';

/** Prázdný stav, když uživatel nemá žádné předměty. */
export function NoSubjects() {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(false);
  return (
    <EmptyState title="Zatím nemáš žádné předměty">
      <p>Vyzkoušej aplikaci na ukázkovém předmětu, importuj materiály z chatu s Claudem, nebo si předmět vytvoř ručně.</p>
      <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
        <button
          type="button"
          className={buttonClass('primary')}
          disabled={loading}
          onClick={async () => {
            setLoading(true);
            const id = await loadSample();
            navigate(`/subjects/${id}`);
          }}
        >
          <Sparkles size={18} aria-hidden="true" />
          Načíst ukázková data
        </button>
        <Link to="/import" className={buttonClass('secondary')}>
          <Upload size={18} aria-hidden="true" />
          Importovat
        </Link>
        <button type="button" className={buttonClass('secondary')} onClick={() => setCreating(true)}>
          <Plus size={18} aria-hidden="true" />
          Vytvořit předmět
        </button>
      </div>
      <SubjectFormDialog open={creating} onClose={() => setCreating(false)} onSaved={(id) => navigate(`/subjects/${id}`)} />
    </EmptyState>
  );
}
