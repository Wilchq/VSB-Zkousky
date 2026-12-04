import { useSettingsStore } from '../../store/settings';
import type { ReaderFont, ReaderFontSize } from '../../lib/model';

const SIZES: { value: ReaderFontSize; label: string }[] = [
  { value: 16, label: 'Menší' },
  { value: 18, label: 'Střední' },
  { value: 20, label: 'Větší' },
];
const FONTS: { value: ReaderFont; label: string; className: string }[] = [
  { value: 'sans', label: 'Bezpatkové', className: '' },
  { value: 'serif', label: 'Patkové', className: 'reader-serif' },
];

/** Volba velikosti a písma čtečky (ukládá se do nastavení). */
export function TypographySettings() {
  const size = useSettingsStore((s) => s.settings.readerFontSize ?? 18);
  const font = useSettingsStore((s) => s.settings.readerFont ?? 'sans');
  const update = useSettingsStore((s) => s.update);
  const option = (active: boolean) =>
    `flex-1 rounded-xl border px-3 py-2.5 font-semibold ${active ? 'border-accent bg-accent-soft text-accent' : 'border-border bg-surface hover:bg-surface-2'}`;
  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Velikost písma</legend>
        <div className="flex gap-2">
          {SIZES.map((s) => (
            <button key={s.value} type="button" aria-pressed={size === s.value} className={option(size === s.value)} onClick={() => void update({ readerFontSize: s.value })}>
              <span style={{ fontSize: s.value }}>Aa</span>
              <span className="block text-xs font-normal text-muted">
                {s.label} ({s.value} px)
              </span>
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Písmo</legend>
        <div className="flex gap-2">
          {FONTS.map((f) => (
            <button key={f.value} type="button" aria-pressed={font === f.value} className={option(font === f.value)} onClick={() => void update({ readerFont: f.value })}>
              <span className={`text-lg ${f.className}`}>Buňka</span>
              <span className="block text-xs font-normal text-muted">{f.label}</span>
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
