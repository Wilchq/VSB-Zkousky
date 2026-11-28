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
import { discardRun, EXAM_RUN_ID, startExam } from '../db/repo/practice';
import { useSettings } from '../store/settings';
import { toast } from '../store/toast';

export default function ExamSetupPage() {
  const setup = usePracticeSetup(false);
  const settings = useSettings();
  const [count, setCount] = useState<number | null>(null);
  const [minutes, setMinutes] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  if (!setup.subjects) return <PageFallback />;
  if (setup.subjects.length === 0) return <NoSubjects />;

  const questionCount = count ?? settings.defaultExamQuestions;
  const limit = minutes ?? settings.defaultExamMinutes;
  const effective = Math.min(questionCount, setup.available);

  async function start() {
    setBusy(true);
    try {
      await discardRun(db, EXAM_RUN_ID);
      const run = await startExam(db, { subjectId: setup.subjectId, topicIds: setup.topicIds, count: effective, minutes: limit }, currentTime(), Math.random);
      if (!run) {
        toast('Pro tento výběr nejsou žádné karty.', 'error');
        return;
      }
      navigate('/learn/exam/run');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink to="/learn" label="Učit se" />
      <PageHeader title="Zkušební test" description="Simulace zkoušky: náhodné otázky napříč okruhy, časový limit, bez nápověd. Na konci známka." />
      {setup.fields}
      <div className={`${cardClass} mt-4 grid gap-4 p-5 sm:grid-cols-2`}>
        <div>
          <label htmlFor="exam-count" className={labelClass}>
            Počet otázek
          </label>
          <input
            id="exam-count"
            type="number"
            inputMode="numeric"
            min={1}
            className={inputClass}
            value={questionCount}
            onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
          />
        </div>
        <div>
          <label htmlFor="exam-minutes" className={labelClass}>
            Časový limit (minuty)
          </label>
          <input
            id="exam-minutes"
            type="number"
            inputMode="numeric"
            min={1}
            max={600}
            className={inputClass}
            value={limit}
            onChange={(e) => setMinutes(Math.min(600, Math.max(1, Number(e.target.value) || 1)))}
          />
        </div>
        {questionCount > setup.available && setup.available > 0 && (
          <p className="text-sm text-warning sm:col-span-2">Ve výběru je jen {setup.available} karet – test jich bude mít tolik.</p>
        )}
      </div>
      <button
        type="button"
        className={buttonClass('primary', 'lg', 'mt-5 w-full sm:w-auto')}
        disabled={busy || effective === 0}
        onClick={() => void start()}
      >
        Spustit test ({effective} otázek, {limit} min)
      </button>
    </div>
  );
}
