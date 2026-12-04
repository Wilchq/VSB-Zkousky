import { useId, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { ImageTextarea } from '../images/ImageTextarea';
import { buttonClass, inputClass, labelClass } from '../styles';
import { moveItem, removeAt, replaceAt } from '../../lib/lesson/edit';

/** Jednoduchá pole editoru lekce: Markdown s Ctrl+V pro obrázek, text a seznam řádků. */

export function FieldError({ id, messages }: { id: string; messages: readonly string[] }) {
  if (messages.length === 0) return null;
  return (
    <p id={id} className="mt-1 text-sm text-danger">
      {messages.join(' ')}
    </p>
  );
}

interface BaseProps {
  label: ReactNode;
  errors?: readonly string[];
  hint?: string;
}

export function MdField({ label, value, onChange, errors = [], hint, rows = 3 }: BaseProps & { value: string; onChange: (v: string) => void; rows?: number }) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label} {hint !== undefined && <span className="font-normal text-muted">{hint}</span>}
      </label>
      <ImageTextarea
        id={id}
        rows={rows}
        className={`${inputClass} resize-y font-mono text-[15px] leading-relaxed`}
        value={value}
        onValueChange={onChange}
        aria-invalid={errors.length > 0}
        aria-describedby={errors.length > 0 ? errId : undefined}
      />
      <FieldError id={errId} messages={errors} />
    </div>
  );
}

export function TextField({ label, value, onChange, errors = [], hint, type = 'text', ...rest }: BaseProps & { value: string; onChange: (v: string) => void; type?: string; min?: number; max?: number; placeholder?: string }) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label} {hint !== undefined && <span className="font-normal text-muted">{hint}</span>}
      </label>
      <input
        id={id}
        type={type}
        className={inputClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={errors.length > 0}
        aria-describedby={errors.length > 0 ? errId : undefined}
        {...rest}
      />
      <FieldError id={errId} messages={errors} />
    </div>
  );
}

/** Ikonová tlačítka nahoru / dolů / smazat pro položku seznamu. */
export function ItemTools({ index, count, onMove, onRemove, what, canRemove = true }: { index: number; count: number; onMove: (dir: -1 | 1) => void; onRemove: () => void; what: string; canRemove?: boolean }) {
  return (
    <span className="flex shrink-0 items-center">
      <button type="button" className={buttonClass('ghost', 'sm', 'px-2')} disabled={index === 0} onClick={() => onMove(-1)} title={`Posunout ${what} nahoru`} aria-label={`Posunout ${what} nahoru`}>
        <ArrowUp size={16} aria-hidden="true" />
      </button>
      <button type="button" className={buttonClass('ghost', 'sm', 'px-2')} disabled={index === count - 1} onClick={() => onMove(1)} title={`Posunout ${what} dolů`} aria-label={`Posunout ${what} dolů`}>
        <ArrowDown size={16} aria-hidden="true" />
      </button>
      <button type="button" className={buttonClass('ghost', 'sm', 'px-2 text-danger')} disabled={!canRemove} onClick={onRemove} title={`Smazat ${what}`} aria-label={`Smazat ${what}`}>
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </span>
  );
}

/** Seznam jednořádkových položek (cíle, body shrnutí, možnosti). */
export function LinesField({
  label,
  items,
  onChange,
  errors = [],
  addLabel,
  what,
  max,
  render,
}: BaseProps & {
  items: string[];
  onChange: (items: string[]) => void;
  addLabel: string;
  what: string;
  max: number;
  /** Doplněk před polem (např. volba správné možnosti). */
  render?: (index: number) => ReactNode;
}) {
  const id = useId();
  const errId = `${id}-err`;
  return (
    <fieldset aria-describedby={errors.length > 0 ? errId : undefined}>
      <legend className={labelClass}>{label}</legend>
      <ol className="space-y-2">
        {items.map((item, i) => (
          <li key={i} className="flex items-center gap-1">
            {render?.(i)}
            <input
              className={inputClass}
              value={item}
              aria-label={`${what} ${i + 1}`}
              onChange={(e) => onChange(replaceAt(items, i, e.target.value))}
            />
            <ItemTools index={i} count={items.length} what={`${what} ${i + 1}`} onMove={(d) => onChange(moveItem(items, i, d))} onRemove={() => onChange(removeAt(items, i))} canRemove={items.length > 1} />
          </li>
        ))}
      </ol>
      {items.length < max && (
        <button type="button" className={buttonClass('ghost', 'sm', 'mt-2 text-accent')} onClick={() => onChange([...items, ''])}>
          <Plus size={16} aria-hidden="true" />
          {addLabel}
        </button>
      )}
      <FieldError id={errId} messages={errors} />
    </fieldset>
  );
}
