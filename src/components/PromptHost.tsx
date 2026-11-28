import { useState, type FormEvent } from 'react';
import { usePromptStore, type PromptOptions } from '../store/prompt';
import { Modal } from './Modal';
import { buttonClass, inputClass, labelClass } from './styles';

/** Vykresluje dialogy vyvolané přes promptDialog(). */
export function PromptHost() {
  const pending = usePromptStore((s) => s.pending);
  const close = usePromptStore((s) => s.close);
  if (!pending) return null;
  return <PromptBody key={pending.title + pending.fields.map((f) => f.initial).join()} options={pending} onClose={close} />;
}

function PromptBody({ options, onClose }: { options: PromptOptions; onClose: (v: Record<string, string> | null) => void }) {
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(options.fields.map((f) => [f.key, f.initial ?? ''])));
  const [error, setError] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const missing = options.fields.find((f) => f.required && !values[f.key]?.trim());
    if (missing) {
      setError(`Vyplň pole „${missing.label}“.`);
      return;
    }
    onClose(values);
  }
  return (
    <Modal open title={options.title} onClose={() => onClose(null)}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {options.message && <p className="text-muted">{options.message}</p>}
        {options.fields.map((f, i) => (
          <div key={f.key}>
            <label htmlFor={`prompt-${f.key}`} className={labelClass}>
              {f.label}
            </label>
            <input
              id={`prompt-${f.key}`}
              className={inputClass}
              value={values[f.key] ?? ''}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              autoFocus={i === 0}
            />
            {f.hint && <p className="mt-1 text-xs text-muted">{f.hint}</p>}
          </div>
        ))}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={buttonClass('secondary')} onClick={() => onClose(null)}>
            Zrušit
          </button>
          <button type="submit" className={buttonClass('primary')}>
            {options.submitLabel ?? 'Uložit'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
