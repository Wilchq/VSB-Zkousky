import { Plus } from 'lucide-react';
import type { LessonBlock, LessonPage } from '../../lib/model';
import { changeCheckKind, moveItem, removeAt, replaceAt } from '../../lib/lesson/edit';
import { LESSON_EDIT_LIMITS } from '../../lib/lesson/validate';
import { pageTitle } from '../../lib/lesson/pages';
import { buttonClass, inputClass, labelClass } from '../styles';
import { FieldError, ItemTools, LinesField, MdField, TextField } from './fields';

/** Formulář jednoho bloku lekce podle typu (zadání v3, sekce 3.7). */
export interface BlockEditorProps {
  block: LessonBlock;
  onChange: (block: LessonBlock) => void;
  /** Chyby pole bloku (`question`, `options` …). */
  errorsFor: (field: string) => string[];
  pages: readonly LessonPage[];
}

const ID_HINT = '(nepovinné; podle něj se páruje uložená odpověď)';

export function BlockEditor({ block, onChange, errorsFor, pages }: BlockEditorProps) {
  const idField =
    block.type === 'estimate' || block.type === 'why' || block.type === 'check' || block.type === 'ownWords' || block.type === 'steps' || block.type === 'task' ? (
      <TextField
        label="Id bloku"
        hint={ID_HINT}
        value={block.id ?? ''}
        errors={errorsFor('id')}
        onChange={(v) => {
          const next = { ...block };
          if (v.trim()) next.id = v.trim();
          else delete next.id;
          onChange(next);
        }}
      />
    ) : null;

  switch (block.type) {
    case 'text':
      return <MdField label="Text" hint="(Markdown, vzorce $…$, obrázky Ctrl+V)" rows={6} value={block.content} errors={errorsFor('content')} onChange={(content) => onChange({ ...block, content })} />;
    case 'mnemonic':
    case 'hook':
      return <MdField label={block.type === 'mnemonic' ? 'Pomůcka' : 'Logický háček (1–3 věty)'} value={block.content} errors={errorsFor('content')} onChange={(content) => onChange({ ...block, content })} />;
    case 'expand':
      return (
        <div className="space-y-3">
          <TextField label="Nadpis" value={block.title} errors={errorsFor('title')} onChange={(title) => onChange({ ...block, title })} />
          <MdField label="Obsah" rows={4} value={block.content} errors={errorsFor('content')} onChange={(content) => onChange({ ...block, content })} />
        </div>
      );
    case 'estimate':
      return (
        <div className="space-y-3">
          <MdField label="Otázka" value={block.question} errors={errorsFor('question')} onChange={(question) => onChange({ ...block, question })} />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={block.options !== undefined}
              onChange={(e) => {
                const next = { ...block };
                if (e.target.checked) next.options = ['', ''];
                else delete next.options;
                onChange(next);
              }}
            />
            Odhad výběrem z možností (jinak vlastní text)
          </label>
          {block.options && (
            <LinesField label="Možnosti" what="možnost" addLabel="Přidat možnost" max={LESSON_EDIT_LIMITS.options[1]} items={block.options} errors={errorsFor('options')} onChange={(options) => onChange({ ...block, options })} />
          )}
          <MdField label="Odhalení" value={block.reveal} errors={errorsFor('reveal')} onChange={(reveal) => onChange({ ...block, reveal })} />
          {idField}
        </div>
      );
    case 'why':
      return (
        <div className="space-y-3">
          <MdField label="Otázka" value={block.question} errors={errorsFor('question')} onChange={(question) => onChange({ ...block, question })} />
          <MdField label="Odpověď s logikou" rows={4} value={block.answer} errors={errorsFor('answer')} onChange={(answer) => onChange({ ...block, answer })} />
          {idField}
        </div>
      );
    case 'ownWords':
      return (
        <div className="space-y-3">
          <MdField label="Zadání" value={block.prompt} errors={errorsFor('prompt')} onChange={(prompt) => onChange({ ...block, prompt })} />
          <MdField label="Vzor" rows={4} value={block.model} errors={errorsFor('model')} onChange={(model) => onChange({ ...block, model })} />
          {idField}
        </div>
      );
    case 'task':
      return (
        <div className="space-y-3">
          <MdField label="Zadání" hint="(Markdown, kód v ```jazyk … ```)" rows={4} value={block.prompt} errors={errorsFor('prompt')} onChange={(prompt) => onChange({ ...block, prompt })} />
          <MdField
            label="Nápověda"
            hint="(nepovinné, zobrazí se po kliknutí)"
            value={block.hint ?? ''}
            errors={errorsFor('hint')}
            onChange={(hint) => {
              const next = { ...block };
              if (hint.trim()) next.hint = hint;
              else delete next.hint;
              onChange(next);
            }}
          />
          <MdField label="Řešení" rows={6} value={block.solution} errors={errorsFor('solution')} onChange={(solution) => onChange({ ...block, solution })} />
          {idField}
        </div>
      );
    case 'check':
      return (
        <div className="space-y-3">
          <fieldset>
            <legend className={labelClass}>Druh otázky</legend>
            <div className="grid grid-cols-3 gap-2">
              {(['mcq', 'truefalse', 'open'] as const).map((k) => (
                <label
                  key={k}
                  className={`flex min-h-10 cursor-pointer items-center justify-center rounded-xl border px-2 text-center text-sm font-medium has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-accent ${
                    block.kind === k ? 'border-accent bg-accent-soft text-accent' : 'border-border bg-surface hover:bg-surface-2'
                  }`}
                >
                  <input type="radio" className="sr-only" checked={block.kind === k} onChange={() => onChange(changeCheckKind(block, k))} />
                  {k === 'mcq' ? 'Výběr z možností' : k === 'truefalse' ? 'Pravda / nepravda' : 'Otevřená'}
                </label>
              ))}
            </div>
          </fieldset>
          <MdField label="Otázka" value={block.question} errors={errorsFor('question')} onChange={(question) => onChange({ ...block, question })} />
          {block.kind === 'mcq' && (
            <>
              <LinesField
                label="Možnosti (označ správnou)"
                what="možnost"
                addLabel="Přidat možnost"
                max={LESSON_EDIT_LIMITS.options[1]}
                items={block.options}
                errors={[...errorsFor('options'), ...errorsFor('correctIndex')]}
                onChange={(options) => onChange({ ...block, options, correctIndex: Math.min(block.correctIndex, options.length - 1) })}
                render={(i) => (
                  <input type="radio" name={`correct-${block.id ?? 'x'}`} className="size-5 shrink-0" checked={block.correctIndex === i} onChange={() => onChange({ ...block, correctIndex: i })} aria-label={`Správná je možnost ${i + 1}`} />
                )}
              />
            </>
          )}
          {block.kind === 'truefalse' && (
            <fieldset>
              <legend className={labelClass}>Správná odpověď</legend>
              <div className="flex gap-4">
                {[true, false].map((v) => (
                  <label key={String(v)} className="flex items-center gap-2">
                    <input type="radio" checked={block.correctBool === v} onChange={() => onChange({ ...block, correctBool: v })} />
                    {v ? 'Pravda' : 'Nepravda'}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          {block.kind === 'open' && <MdField label="Vzorová odpověď" value={block.answer} errors={errorsFor('answer')} onChange={(answer) => onChange({ ...block, answer })} />}
          <MdField label="Vysvětlení logiky" value={block.explanation} errors={errorsFor('explanation')} onChange={(explanation) => onChange({ ...block, explanation })} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={block.required} onChange={(e) => onChange({ ...block, required: e.target.checked })} />
            Povinná – bez odpovědi nejde listovat dál
          </label>
          {idField}
        </div>
      );
    case 'steps': {
      const max = LESSON_EDIT_LIMITS.steps[1];
      return (
        <div className="space-y-3">
          <TextField label="Nadpis" hint="(nepovinné)" value={block.title ?? ''} onChange={(title) => onChange({ ...block, title: title || undefined })} />
          <MdField label="Zadání" hint="(nepovinné)" value={block.intro ?? ''} onChange={(intro) => onChange({ ...block, intro: intro || undefined })} />
          <fieldset>
            <legend className={labelClass}>Kroky</legend>
            <ol className="space-y-3">
              {block.steps.map((s, i) => (
                <li key={i} className="rounded-xl border border-border p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-sm font-semibold">Krok {i + 1}</span>
                    <ItemTools
                      index={i}
                      count={block.steps.length}
                      what={`krok ${i + 1}`}
                      canRemove={block.steps.length > LESSON_EDIT_LIMITS.steps[0]}
                      onMove={(d) => onChange({ ...block, steps: moveItem(block.steps, i, d) })}
                      onRemove={() => onChange({ ...block, steps: removeAt(block.steps, i) })}
                    />
                  </div>
                  <div className="space-y-2">
                    <MdField label="Obsah" rows={2} value={s.content} onChange={(content) => onChange({ ...block, steps: replaceAt(block.steps, i, { ...s, content }) })} />
                    <MdField label="Proč" rows={2} value={s.why} onChange={(why) => onChange({ ...block, steps: replaceAt(block.steps, i, { ...s, why }) })} />
                  </div>
                </li>
              ))}
            </ol>
            {block.steps.length < max && (
              <button type="button" className={buttonClass('ghost', 'sm', 'mt-2 text-accent')} onClick={() => onChange({ ...block, steps: [...block.steps, { content: '', why: '' }] })}>
                <Plus size={16} aria-hidden="true" />
                Přidat krok
              </button>
            )}
            <FieldError id={`steps-${block.id ?? ''}-err`} messages={errorsFor('steps')} />
          </fieldset>
          {idField}
        </div>
      );
    }
    case 'summary':
      return <LinesField label="Body shrnutí" what="bod" addLabel="Přidat bod" max={LESSON_EDIT_LIMITS.points} items={block.points} errors={errorsFor('points')} onChange={(points) => onChange({ ...block, points })} />;
    case 'terms':
      return (
        <fieldset>
          <legend className={labelClass}>Pojmy</legend>
          <ol className="space-y-2">
            {block.terms.map((t, i) => (
              <li key={i} className="grid gap-2 rounded-xl border border-border p-2 sm:grid-cols-[1fr_2fr_auto]">
                <input className={inputClass} aria-label={`Pojem ${i + 1}`} placeholder="Pojem" value={t.term} onChange={(e) => onChange({ ...block, terms: replaceAt(block.terms, i, { ...t, term: e.target.value }) })} />
                <input className={inputClass} aria-label={`Význam pojmu ${i + 1}`} placeholder="Význam" value={t.meaning} onChange={(e) => onChange({ ...block, terms: replaceAt(block.terms, i, { ...t, meaning: e.target.value }) })} />
                <span className="flex items-center gap-1">
                  <select
                    className={`${inputClass} w-auto`}
                    aria-label={`Stránka s výkladem pojmu ${i + 1}`}
                    value={t.pageId ?? ''}
                    onChange={(e) => {
                      const next = { ...t };
                      if (e.target.value) next.pageId = e.target.value;
                      else delete next.pageId;
                      onChange({ ...block, terms: replaceAt(block.terms, i, next) });
                    }}
                  >
                    <option value="">bez odkazu</option>
                    {pages.map((p, pi) => (
                      <option key={p.id} value={p.id}>
                        {pageTitle(p, pi)}
                      </option>
                    ))}
                  </select>
                  <ItemTools
                    index={i}
                    count={block.terms.length}
                    what={`pojem ${i + 1}`}
                    canRemove={block.terms.length > 1}
                    onMove={(d) => onChange({ ...block, terms: moveItem(block.terms, i, d) })}
                    onRemove={() => onChange({ ...block, terms: removeAt(block.terms, i) })}
                  />
                </span>
              </li>
            ))}
          </ol>
          {block.terms.length < LESSON_EDIT_LIMITS.terms && (
            <button type="button" className={buttonClass('ghost', 'sm', 'mt-2 text-accent')} onClick={() => onChange({ ...block, terms: [...block.terms, { term: '', meaning: '' }] })}>
              <Plus size={16} aria-hidden="true" />
              Přidat pojem
            </button>
          )}
          <FieldError id="terms-err" messages={errorsFor('terms')} />
        </fieldset>
      );
  }
}
