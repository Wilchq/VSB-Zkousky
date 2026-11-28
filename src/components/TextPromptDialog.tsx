import { useState, type FormEvent } from 'react';
import { Modal } from './Modal';
import { buttonClass, inputClass, labelClass } from './styles';

interface TextPromptDialogProps {
  open: boolean;
  title: string;
  label: string;
  initialValue?: string;
  submitLabel?: string;
  onClose: () => void;
  onSubmit: (value: string) => void | Promise<void>;
}

/** Jednoduchý dialog s jedním textovým polem (např. název okruhu). */
export function TextPromptDialog(props: TextPromptDialogProps) {
  return (
    <Modal open={props.open} onClose={props.onClose} title={props.title}>
      {props.open && <PromptForm {...props} />}
    </Modal>
  );
}

function PromptForm({ label, initialValue = '', submitLabel = 'Uložit', onClose, onSubmit }: TextPromptDialogProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!value.trim()) {
      setError('Pole nesmí být prázdné.');
      return;
    }
    await onSubmit(value.trim());
    onClose();
  }
  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <label htmlFor="prompt-input" className={labelClass}>
        {label}
      </label>
      <input
        id="prompt-input"
        className={inputClass}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-invalid={!!error}
        aria-describedby={error ? 'prompt-error' : undefined}
        autoFocus
      />
      {error && (
        <p id="prompt-error" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className={buttonClass('secondary')} onClick={onClose}>
          Zrušit
        </button>
        <button type="submit" className={buttonClass('primary')}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
