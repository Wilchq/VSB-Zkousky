import { useState } from 'react';
import { AlertTriangle, GraduationCap, RotateCcw, Timer } from 'lucide-react';
import { validateGradeScale } from '../lib/grading';
import { DEFAULT_SETTINGS, type GradeScale } from '../lib/model';
import { gradeScalePreview, parseGradeBound, parseSetting, SETTING_RANGES, type NumericSettingKey } from '../lib/settingsRules';
import { useSettings, useSettingsStore } from '../store/settings';
import { toast } from '../store/toast';
import { buttonClass, cardClass, inputClass, labelClass } from './styles';

const SAVED_HINT = 'Změny se ukládají hned.';

/** Číselné pole, které se uloží hned po platné změně; chyba se ukáže přímo u pole. */
function NumberSetting({ settingKey, unit, hint }: { settingKey: NumericSettingKey; unit?: string; hint?: string }) {
  const stored = useSettings()[settingKey];
  const update = useSettingsStore((s) => s.update);
  const [text, setText] = useState(String(stored));
  const [error, setError] = useState<string | null>(null);
  const [seen, setSeen] = useState(stored);
  // Změna zvenku (obnova zálohy, jiná karta) – pole převezme novou hodnotu.
  if (seen !== stored) {
    setSeen(stored);
    const current = parseSetting(settingKey, text);
    if (!current.ok || current.value !== stored) {
      setText(String(stored));
      setError(null);
    }
  }
  const { min, max, label } = SETTING_RANGES[settingKey];
  const id = `set-${settingKey}`;

  function change(value: string) {
    setText(value);
    const result = parseSetting(settingKey, value);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    if (result.value !== stored) void update({ [settingKey]: result.value });
  }

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={1}
          className={`${inputClass} ${error ? 'border-danger' : ''}`}
          value={text}
          onChange={(e) => change(e.target.value)}
          onBlur={() => {
            // Neplatný text po opuštění pole vrátíme na uloženou hodnotu.
            if (error) {
              setText(String(stored));
              setError(null);
            }
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-hint`}
        />
        {unit && <span className="shrink-0 text-sm text-muted">{unit}</span>}
      </div>
      <p id={`${id}-hint`} className={`mt-1 text-xs ${error ? 'font-medium text-danger' : 'text-muted'}`} aria-live="polite">
        {error ?? `${hint ? `${hint} ` : ''}Rozsah ${min}–${max}.`}
      </p>
    </div>
  );
}

function DayStartSetting() {
  const { dayStartHour } = useSettings();
  const update = useSettingsStore((s) => s.update);
  const [changed, setChanged] = useState(false);
  const { min, max } = SETTING_RANGES.dayStartHour;
  const hours = Array.from({ length: max - min + 1 }, (_, i) => min + i);
  if (!hours.includes(dayStartHour)) hours.push(dayStartHour);

  return (
    <div>
      <label htmlFor="set-dayStartHour" className={labelClass}>
        {SETTING_RANGES.dayStartHour.label}
      </label>
      <select
        id="set-dayStartHour"
        className={inputClass}
        value={dayStartHour}
        aria-describedby="set-dayStartHour-hint"
        onChange={(e) => {
          setChanged(true);
          void update({ dayStartHour: Number(e.target.value) });
        }}
      >
        {hours.map((h) => (
          <option key={h} value={h}>
            {h}:00
          </option>
        ))}
      </select>
      <p id="set-dayStartHour-hint" className="mt-1 text-xs text-muted">
        Učení po půlnoci se do této hodiny počítá ještě do předchozího dne.
      </p>
      <div role="status">
        {changed && (
          <p className="mt-2 flex gap-2 rounded-lg bg-warning/10 p-2 text-sm">
            <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" aria-hidden="true" />
            Den teď začíná v {dayStartHour}:00. Podle toho se přepočítá, co je „dnes“ – fronta opakování, série dní i statistiky.
          </p>
        )}
      </div>
    </div>
  );
}

/** Sekce Učení: limity a začátek studijního dne. */
export function LearningSettings() {
  return (
    <section id="uceni" className={`${cardClass} mt-4 scroll-mt-6 p-5`} aria-labelledby="uceni-title">
      <h2 id="uceni-title" className="flex items-center gap-2 text-lg font-semibold">
        <GraduationCap size={20} aria-hidden="true" />
        Učení
      </h2>
      <p className="mb-4 text-sm text-muted">{SAVED_HINT}</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <NumberSetting settingKey="newCardsPerDay" hint="Kolik nových karet se denně zařadí do opakování." />
        <NumberSetting settingKey="maxReviewsPerDay" />
        <DayStartSetting />
      </div>
    </section>
  );
}

function GradeScaleSetting() {
  const stored = useSettings().gradeScale;
  const update = useSettingsStore((s) => s.update);
  const [texts, setTexts] = useState<string[]>(stored.map(String));
  const [seen, setSeen] = useState(stored);
  const [errors, setErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<(string | null)[]>([null, null, null, null]);
  const isDefault = stored.join(',') === DEFAULT_SETTINGS.gradeScale.join(',');
  if (seen.join(',') !== stored.join(',')) {
    setSeen(stored);
    if (texts.join(',') !== stored.join(',')) {
      setTexts(stored.map(String));
      setErrors([]);
      setFieldErrors([null, null, null, null]);
    }
  }

  function change(index: number, value: string) {
    const next = texts.map((t, i) => (i === index ? value : t));
    setTexts(next);
    const parsed = next.map(parseGradeBound);
    setFieldErrors(parsed.map((r) => (r.ok ? null : r.error)));
    if (parsed.some((r) => !r.ok)) {
      setErrors([]);
      return;
    }
    const scale = parsed.map((r) => (r.ok ? r.value : 0)) as GradeScale;
    const problems = validateGradeScale(scale);
    setErrors(problems);
    if (problems.length === 0 && scale.join(',') !== stored.join(',')) void update({ gradeScale: scale });
  }

  return (
    <fieldset aria-describedby="scale-preview">
      <legend className={labelClass}>Stupnice známek (minimální % pro známku)</legend>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {texts.map((v, i) => (
          <div key={i}>
            <label htmlFor={`scale-${i}`} className="mb-1 block text-sm">
              Známka {i + 1}
            </label>
            <div className="flex items-center gap-2">
              <input
                id={`scale-${i}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={100}
                className={`${inputClass} ${fieldErrors[i] || errors.length ? 'border-danger' : ''}`}
                value={v}
                onChange={(e) => change(i, e.target.value)}
                aria-invalid={fieldErrors[i] || errors.length ? true : undefined}
                aria-describedby={fieldErrors[i] ? `scale-${i}-err` : undefined}
              />
              <span className="text-sm text-muted">%</span>
            </div>
            {fieldErrors[i] && (
              <p id={`scale-${i}-err`} className="mt-1 text-xs font-medium text-danger">
                {fieldErrors[i]}
              </p>
            )}
          </div>
        ))}
      </div>
      <div aria-live="polite">
        {errors.map((e) => (
          <p key={e} className="mt-2 text-sm font-medium text-danger">
            {e}
          </p>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p id="scale-preview" className="text-sm">
          <span className="text-muted">Uloženo: </span>
          {gradeScalePreview(stored)}
        </p>
        <button
          type="button"
          className={buttonClass('ghost', 'sm')}
          disabled={isDefault && errors.length === 0 && fieldErrors.every((e) => !e)}
          onClick={() => {
            void update({ gradeScale: [...DEFAULT_SETTINGS.gradeScale] as GradeScale });
            setTexts(DEFAULT_SETTINGS.gradeScale.map(String));
            setErrors([]);
            setFieldErrors([null, null, null, null]);
            toast('Stupnice byla obnovena na výchozí.', 'success');
          }}
        >
          <RotateCcw size={16} aria-hidden="true" />
          Obnovit výchozí
        </button>
      </div>
    </fieldset>
  );
}

/** Sekce Zkušební test: výchozí délka, počet otázek a stupnice známek. */
export function ExamSettings() {
  return (
    <section id="test" className={`${cardClass} mt-4 scroll-mt-6 p-5`} aria-labelledby="test-title">
      <h2 id="test-title" className="flex items-center gap-2 text-lg font-semibold">
        <Timer size={20} aria-hidden="true" />
        Zkušební test
      </h2>
      <p className="mb-4 text-sm text-muted">{SAVED_HINT}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <NumberSetting settingKey="defaultExamMinutes" unit="min" />
        <NumberSetting settingKey="defaultExamQuestions" unit="otázek" />
      </div>
      <div className="mt-5">
        <GradeScaleSetting />
      </div>
    </section>
  );
}
