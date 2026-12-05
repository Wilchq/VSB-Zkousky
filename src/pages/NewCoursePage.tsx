import { useEffect, useMemo, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { BackLink } from '../components/BackLink';
import { PageHeader } from '../components/PageHeader';
import { PromptOutput } from '../components/course/PromptOutput';
import { usePasteToImport } from '../components/course/usePasteToImport';
import { buttonClass, cardClass, inputClass, labelClass } from '../components/styles';
import {
  buildCoursePrompt,
  COURSE_FOCUS_LABELS,
  COURSE_FOCUSES,
  COURSE_LANGUAGE_LABELS,
  COURSE_LANGUAGES,
  COURSE_TIME_LABELS,
  COURSE_TIMES,
  courseFormReady,
  EMPTY_COURSE_FORM,
  normalizeCourseForm,
  type CourseForm,
} from '../lib/course/prompt';

const DRAFT_KEY = 'vsb-zkousky:course-draft';

function loadDraft(): CourseForm {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    return raw ? normalizeCourseForm(JSON.parse(raw)) : EMPTY_COURSE_FORM;
  } catch {
    return EMPTY_COURSE_FORM;
  }
}

function saveDraft(form: CourseForm) {
  try {
    if (JSON.stringify(form) === JSON.stringify(EMPTY_COURSE_FORM)) localStorage.removeItem(DRAFT_KEY);
    else localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
  } catch {
    // Bez úložiště (soukromé okno) se koncept jen nepamatuje.
  }
}

function Choice<T extends string>({ name, legend, values, labels, value, onChange }: { name: string; legend: string; values: readonly T[]; labels: Record<T, string>; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className={labelClass}>{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {values.map((v) => (
          <label
            key={v}
            className={`cursor-pointer rounded-xl border px-3 py-2 text-sm font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
              value === v ? 'border-accent bg-accent-soft text-accent' : 'border-border hover:bg-surface-2'
            }`}
          >
            <input type="radio" name={name} value={v} checked={value === v} onChange={() => onChange(v)} className="sr-only" />
            {labels[v]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Formulář „Nový kurz“ → prompt pro Clauda s vyhledáváním (koncept se pamatuje). */
export default function NewCoursePage() {
  const [form, setForm] = useState<CourseForm>(loadDraft);
  usePasteToImport();
  useEffect(() => saveDraft(form), [form]);
  const prompt = useMemo(() => buildCoursePrompt(form), [form]);
  const ready = courseFormReady(form);
  const set = <K extends keyof CourseForm>(key: K, value: CourseForm[K]) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <div className="mx-auto max-w-6xl">
      <BackLink to="/courses" label="Kurzy" />
      <PageHeader title="Nový kurz" description="Popiš, co se chceš naučit. Z odpovědí se složí prompt – Claude podle něj najde zdroje a postaví kurz." />

      <div className="grid gap-6 lg:grid-cols-2">
        <form className={`${cardClass} space-y-4 p-5`} onSubmit={(e) => e.preventDefault()} aria-label="Zadání kurzu">
          <div>
            <label htmlFor="course-topic" className={labelClass}>
              Co se chci naučit <span className="text-danger">*</span>
            </label>
            <textarea
              id="course-topic"
              required
              rows={3}
              className={inputClass}
              value={form.topic}
              onChange={(e) => set('topic', e.target.value)}
              placeholder="Např. základy Pythonu pro automatizaci práce s tabulkami"
            />
          </div>
          <div>
            <label htmlFor="course-why" className={labelClass}>
              Proč / k čemu <span className="font-normal text-muted">(nepovinné)</span>
            </label>
            <textarea id="course-why" rows={2} className={inputClass} value={form.why} onChange={(e) => set('why', e.target.value)} placeholder="Např. chci si zjednodušit reporty v práci" />
          </div>
          <div>
            <label htmlFor="course-known" className={labelClass}>
              Co už umím <span className="font-normal text-muted">(nepovinné)</span>
            </label>
            <textarea id="course-known" rows={2} className={inputClass} value={form.known} onChange={(e) => set('known', e.target.value)} placeholder="Např. Excel a vzorce, programovat ne" />
          </div>
          <Choice name="time" legend="Kolik času tomu dám" values={COURSE_TIMES} labels={COURSE_TIME_LABELS} value={form.time} onChange={(v) => set('time', v)} />
          <Choice name="focus" legend="Zaměření" values={COURSE_FOCUSES} labels={COURSE_FOCUS_LABELS} value={form.focus} onChange={(v) => set('focus', v)} />
          <Choice name="language" legend="Jazyk zdrojů" values={COURSE_LANGUAGES} labels={COURSE_LANGUAGE_LABELS} value={form.language} onChange={(v) => set('language', v)} />
          <p className="text-xs text-muted">Kurz bude vždy česky. Koncept formuláře se pamatuje v tomto prohlížeči.</p>
          <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => setForm(EMPTY_COURSE_FORM)}>
            <RotateCcw size={16} aria-hidden="true" />
            Vymazat formulář
          </button>
        </form>

        <section className={`${cardClass} p-5`} aria-label="Prompt pro Clauda">
          <PromptOutput prompt={prompt} ready={ready} notReadyText="Vyplň, co se chceš naučit – prompt se tu objeví." rows={16} />
        </section>
      </div>
    </div>
  );
}
