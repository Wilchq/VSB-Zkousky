import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BackLink } from '../components/BackLink';
import { currentTime } from '../components/clock';
import { PageFallback } from '../components/Layout';
import { NoSubjects } from '../components/NoSubjects';
import { PageHeader } from '../components/PageHeader';
import { usePracticeSetup } from '../components/practice/PracticeSetup';
import { buttonClass, cardClass, inputClass, labelClass } from '../components/styles';
import { db } from '../db/db';
import { finishQuiz, loadQuizRun, startQuiz } from '../db/repo/practice';
import { toast } from '../store/toast';

export default function QuizSetupPage() {
  // Kvíz jde i z kurzu; zkušební test jen z předmětů.
  const setup = usePracticeSetup(true, 'all');
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  if (!setup.subjects) return <PageFallback />;
  if (setup.subjects.length === 0) return <NoSubjects />;

  const effective = Math.min(count, setup.available);

  async function start() {
    setBusy(true);
    try {
      const existing = await loadQuizRun(db);
      if (existing) await finishQuiz(db, existing, currentTime());
      const run = await startQuiz(db, { subjectId: setup.subjectId, topicIds: setup.topicIds, types: setup.types, count: effective }, currentTime(), Math.random);
      if (!run) {
        toast('Pro tento výběr nejsou žádné karty.', 'error');
        return;
      }
      navigate('/learn/quiz/run');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink to="/learn" label="Učit se" />
      <PageHeader title="Kvíz" description="Procvičení bez vlivu na plán opakování. Po každé otázce uvidíš vysvětlení." />
      {setup.fields}
      <div className={`${cardClass} mt-4 p-5`}>
        <label htmlFor="quiz-count" className={labelClass}>
          Počet otázek
        </label>
        <input
          id="quiz-count"
          type="number"
          inputMode="numeric"
          min={1}
          max={Math.max(1, setup.available)}
          className={`${inputClass} max-w-32`}
          value={count}
          onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
        />
      </div>
      <button
        type="button"
        className={buttonClass('primary', 'lg', 'mt-5 w-full sm:w-auto')}
        disabled={busy || effective === 0}
        onClick={() => void start()}
      >
        Začít kvíz ({effective})
      </button>
    </div>
  );
}
