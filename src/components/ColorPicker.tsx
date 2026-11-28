import { Check } from 'lucide-react';
import { PALETTE, PALETTE_KEYS, type PaletteKey } from '../lib/palette';

interface ColorPickerProps {
  value: PaletteKey;
  onChange: (key: PaletteKey) => void;
}

/** Výběr barvy předmětu z palety (radio skupina). */
export function ColorPicker({ value, onChange }: ColorPickerProps) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold">Barva</legend>
      <div className="flex flex-wrap gap-2">
        {PALETTE_KEYS.map((key) => {
          const c = PALETTE[key];
          return (
            <label
              key={key}
              title={c.label}
              className="subject-color relative grid size-11 cursor-pointer place-items-center rounded-full has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
              style={{ '--subject-light': c.light, '--subject-dark': c.dark } as React.CSSProperties}
            >
              <input
                type="radio"
                name="subject-color"
                value={key}
                checked={value === key}
                onChange={() => onChange(key)}
                className="sr-only"
                aria-label={c.label}
              />
              <span className="absolute inset-0 rounded-full bg-subject" aria-hidden="true" />
              {value === key && <Check size={22} strokeWidth={3} className="relative text-white dark:text-black" aria-hidden="true" />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
