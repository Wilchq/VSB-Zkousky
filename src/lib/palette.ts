/**
 * Paleta barev předmětů. Každá barva má variantu pro světlý a tmavý režim.
 * Kontrast vůči pozadí a povrchu aplikace je ověřen testem (WCAG AA 4,5 : 1).
 */
export const PALETTE = {
  indigo: { label: 'Indigo', light: '#4338ca', dark: '#a5b4fc' },
  blue: { label: 'Modrá', light: '#1d4ed8', dark: '#93c5fd' },
  cyan: { label: 'Tyrkysová', light: '#0d6b85', dark: '#67e8f9' },
  teal: { label: 'Zelenomodrá', light: '#0e6d65', dark: '#5eead4' },
  green: { label: 'Zelená', light: '#13703a', dark: '#86efac' },
  amber: { label: 'Jantarová', light: '#8f5206', dark: '#fcd34d' },
  orange: { label: 'Oranžová', light: '#b23a0b', dark: '#fdba74' },
  red: { label: 'Červená', light: '#b91c1c', dark: '#fca5a5' },
  pink: { label: 'Růžová', light: '#be185d', dark: '#f9a8d4' },
  purple: { label: 'Fialová', light: '#7e22ce', dark: '#d8b4fe' },
} as const;

export type PaletteKey = keyof typeof PALETTE;

export const PALETTE_KEYS = Object.keys(PALETTE) as PaletteKey[];

export function isPaletteKey(value: string): value is PaletteKey {
  return value in PALETTE;
}

/** Inline styl, který nastaví CSS proměnné barvy předmětu (třída `.subject-color` v index.css). */
export function subjectColorStyle(key: PaletteKey): Record<string, string> {
  const c = PALETTE[key] ?? PALETTE.indigo;
  return { '--subject-light': c.light, '--subject-dark': c.dark };
}

/** Pozadí aplikace pro kontrolu kontrastu (musí odpovídat index.css). */
export const THEME_BACKGROUNDS = {
  light: ['#f5f5f2', '#fdfdfb', '#ecece7'],
  dark: ['#17181b', '#202226', '#2a2c31'],
} as const;

function channel(hex: string, offset: number): number {
  const v = parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}

/** Kontrastní poměr dvou barev ve tvaru #rrggbb (WCAG 2). */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
