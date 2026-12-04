import { useState, type FormEvent } from 'react';
import { db } from '../db/db';
import { createSubject, updateSubject, type SubjectInput } from '../db/repo/content';
import type { Subject } from '../lib/model';
import { PALETTE_KEYS } from '../lib/palette';
import { toast } from '../store/toast';
import { ColorPicker } from './ColorPicker';
import { LEARNING_STYLE_HINTS } from './book/links';
import { LEARNING_STYLE_LABELS, type LearningStyle } from '../lib/model';

const LEARNING_STYLES: LearningStyle[] = ['porozumeni', 'pamet', 'mix'];
import { Modal } from './Modal';
import { buttonClass, inputClass, labelClass } from './styles';

interface SubjectFormDialogProps {
  open: boolean;
  onClose: () => void;
  /** Upravovaný předmět; bez něj se vytváří nový. */
  subject?: Subject;
  onSaved?: (id: string) => void;
  /** Index výchozí barvy pro nový předmět (aby se barvy střídaly). */
  colorSeed?: number;
}

export function SubjectFormDialog({ open, onClose, subject, onSaved, colorSeed = 0 }: SubjectFormDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={subject ? 'Upravit předmět' : 'Nový předmět'}>
      {open && <SubjectForm subject={subject} onClose={onClose} onSaved={onSaved} colorSeed={colorSeed} />}
    </Modal>
  );
}

function SubjectForm({ subject, onClose, onSaved, colorSeed }: Omit<SubjectFormDialogProps, 'open'>) {
  const [form, setForm] = useState<SubjectInput>({
    name: subject?.name ?? '',
    color: subject?.color ?? PALETTE_KEYS[(colorSeed ?? 0) % PALETTE_KEYS.length],
    examDate: subject?.examDate ?? '',
    examNote: subject?.examNote ?? '',
    style: subject?.style,
  });
  const [error, setError] = useState('');

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) {
      setError('Vyplň název předmětu.');
      return;
    }
    if (subject) {
      await updateSubject(db, subject.id, form);
      toast('Předmět byl uložen.', 'success');
      onSaved?.(subject.id);
    } else {
      const created = await createSubject(db, form, Date.now());
      toast(`Předmět „${created.name}“ byl vytvořen.`, 'success');
      onSaved?.(created.id);
    }
    onClose();
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
      <div>
        <label htmlFor="subject-name" className={labelClass}>
          Název
        </label>
        <input
          id="subject-name"
          className={inputClass}
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          aria-invalid={!!error}
          aria-describedby={error ? 'subject-name-error' : undefined}
          autoFocus
        />
        {error && (
          <p id="subject-name-error" className="mt-1 text-sm text-danger">
            {error}
          </p>
        )}
      </div>
      <ColorPicker value={form.color} onChange={(color) => setForm({ ...form, color })} />
      <div>
        <label htmlFor="subject-exam" className={labelClass}>
          Datum zkoušky <span className="font-normal text-muted">(nepovinné)</span>
        </label>
        <input
          id="subject-exam"
          type="date"
          className={inputClass}
          value={form.examDate}
          onChange={(e) => setForm({ ...form, examDate: e.target.value })}
        />
      </div>
      <div>
        <label htmlFor="subject-note" className={labelClass}>
          Poznámka ke zkoušce <span className="font-normal text-muted">(nepovinné)</span>
        </label>
        <textarea
          id="subject-note"
          rows={2}
          className={inputClass}
          placeholder="Např. písemka + ústní část, učebna…"
          value={form.examNote}
          onChange={(e) => setForm({ ...form, examNote: e.target.value })}
        />
      </div>
      <div>
        <label htmlFor="subject-style" className={labelClass}>
          Styl učení
        </label>
        <select
          id="subject-style"
          className={inputClass}
          value={form.style ?? ''}
          onChange={(e) => setForm({ ...form, style: (e.target.value || undefined) as LearningStyle | undefined })}
          aria-describedby="subject-style-hint"
        >
          {!subject?.style && <option value="">Nenastaveno (mix – převezme styl z importu učebnice)</option>}
          {LEARNING_STYLES.map((s) => (
            <option key={s} value={s}>
              {LEARNING_STYLE_LABELS[s]}
            </option>
          ))}
        </select>
        <p id="subject-style-hint" className="mt-1 text-sm text-muted">
          {LEARNING_STYLE_HINTS[form.style ?? 'mix']} Lekce může mít vlastní styl.
        </p>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className={buttonClass('secondary')} onClick={onClose}>
          Zrušit
        </button>
        <button type="submit" className={buttonClass('primary')}>
          {subject ? 'Uložit' : 'Vytvořit'}
        </button>
      </div>
    </form>
  );
}
