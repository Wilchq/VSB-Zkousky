import { useState, type FormEvent } from 'react';
import { validateGradeScale } from '../lib/grading';
import type { GradeScale } from '../lib/model';
import { useSettings, useSettingsStore } from '../store/settings';
import { toast } from '../store/toast';
import { MessageList } from './ImportPreview';
import { buttonClass, cardClass, inputClass, labelClass } from './styles';

interface Form {
  newCardsPerDay: string;
  maxReviewsPerDay: string;
  dayStartHour: string;
  defaultExamMinutes: string;
  defaultExamQuestions: string;
  gradeScale: [string, string, string, string];
}

function intIn(value: string, min: number, max: number): number | null {
  const n = Number(value);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}

/** Nastavení učení: limity, začátek studijního dne, stupnice známek a výchozí zkušební test. */
export function LearningSettings() {
  const settings = useSettings();
  return <LearningForm key={JSON.stringify(settings)} />;
}

function LearningForm() {
  const settings = useSettings();
  const update = useSettingsStore((s) => s.update);
  const [form, setForm] = useState<Form>({
    newCardsPerDay: String(settings.newCardsPerDay),
    maxReviewsPerDay: String(settings.maxReviewsPerDay),
    dayStartHour: String(settings.dayStartHour),
    defaultExamMinutes: String(settings.defaultExamMinutes),
    defaultExamQuestions: String(settings.defaultExamQuestions),
    gradeScale: settings.gradeScale.map(String) as Form['gradeScale'],
  });
  const [errors, setErrors] = useState<string[]>([]);

  function submit(e: FormEvent) {
    e.preventDefault();
    const problems: string[] = [];
    const newCards = intIn(form.newCardsPerDay, 0, 999);
    const maxReviews = intIn(form.maxReviewsPerDay, 1, 9999);
    const dayStart = intIn(form.dayStartHour, 0, 12);
    const examMinutes = intIn(form.defaultExamMinutes, 1, 600);
    const examQuestions = intIn(form.defaultExamQuestions, 1, 500);
    const scale = form.gradeScale.map(Number) as GradeScale;
    if (newCards === null) problems.push('Limit nových karet musí být celé číslo 0–999.');
    if (maxReviews === null) problems.push('Maximum opakování musí být celé číslo 1–9999.');
    if (dayStart === null) problems.push('Začátek dne musí být hodina 0–12.');
    if (examMinutes === null) problems.push('Délka testu musí být 1–600 minut.');
    if (examQuestions === null) problems.push('Počet otázek testu musí být 1–500.');
    problems.push(...validateGradeScale(scale));
    setErrors(problems);
    if (problems.length > 0) return;
    void update({
      newCardsPerDay: newCards!,
      maxReviewsPerDay: maxReviews!,
      dayStartHour: dayStart!,
      defaultExamMinutes: examMinutes!,
      defaultExamQuestions: examQuestions!,
      gradeScale: scale,
    }).then(() => toast('Nastavení bylo uloženo.', 'success'));
  }

  const field = (key: Exclude<keyof Form, 'gradeScale'>, label: string, hint?: string) => (
    <div>
      <label htmlFor={`set-${key}`} className={labelClass}>
        {label}
      </label>
      <input
        id={`set-${key}`}
        type="number"
        inputMode="numeric"
        className={inputClass}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        aria-describedby={hint ? `set-${key}-hint` : undefined}
      />
      {hint && (
        <p id={`set-${key}-hint`} className="mt-1 text-xs text-muted">
          {hint}
        </p>
      )}
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className={`${cardClass} mt-4 space-y-5 p-5`}>
      <h2 className="text-lg font-semibold">Učení</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        {field('newCardsPerDay', 'Nových karet za den', 'Kolik nových karet se denně zařadí do opakování.')}
        {field('maxReviewsPerDay', 'Maximum opakování za den')}
        <div>
          <label htmlFor="set-dayStartHour" className={labelClass}>
            Začátek studijního dne
          </label>
          <select id="set-dayStartHour" className={inputClass} value={form.dayStartHour} onChange={(e) => setForm({ ...form, dayStartHour: e.target.value })}>
            {Array.from({ length: 13 }, (_, h) => (
              <option key={h} value={h}>
                {h}:00
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-muted">Učení po půlnoci se do této hodiny počítá ještě do předchozího dne.</p>
        </div>
      </div>

      <fieldset>
        <legend className={labelClass}>Stupnice známek zkušebního testu (minimální %)</legend>
        <div className="grid grid-cols-4 gap-2">
          {form.gradeScale.map((v, i) => (
            <label key={i} className="block">
              <span className="mb-1 block text-sm">Známka {i + 1}</span>
              <input
                type="number"
                inputMode="numeric"
                className={inputClass}
                value={v}
                onChange={(e) => {
                  const next = [...form.gradeScale] as Form['gradeScale'];
                  next[i] = e.target.value;
                  setForm({ ...form, gradeScale: next });
                }}
              />
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted">Pod hranicí pro známku 4 je známka 5. Hranice musí klesat.</p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        {field('defaultExamMinutes', 'Výchozí délka testu (minuty)')}
        {field('defaultExamQuestions', 'Výchozí počet otázek testu')}
      </div>

      <MessageList title="Nastavení nejde uložit" items={errors} tone="error" />
      <button type="submit" className={buttonClass('primary')}>
        Uložit nastavení učení
      </button>
    </form>
  );
}
