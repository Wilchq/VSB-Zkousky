import { validateClozeText } from './cloze';
import type { CardContent } from './model';

export const MCQ_MIN_OPTIONS = 2;
export const MCQ_MAX_OPTIONS = 6;

/** Ověří obsah karty z editoru. Vrací seznam českých chyb (prázdný = v pořádku). */
export function validateCardContent(card: CardContent): string[] {
  if (card.type === 'cloze') return validateClozeText(card.question);
  const errors: string[] = [];
  if (!card.question.trim()) errors.push('Vyplň otázku.');
  switch (card.type) {
    case 'flashcard':
    case 'open':
      if (!card.answer.trim()) errors.push('Vyplň odpověď.');
      break;
    case 'mcq': {
      const opts = card.options.map((o) => o.trim());
      if (opts.length < MCQ_MIN_OPTIONS || opts.length > MCQ_MAX_OPTIONS) {
        errors.push(`Počet možností musí být ${MCQ_MIN_OPTIONS}–${MCQ_MAX_OPTIONS}.`);
      }
      if (opts.some((o) => !o)) errors.push('Žádná možnost nesmí být prázdná.');
      if (new Set(opts).size !== opts.length) errors.push('Možnosti se nesmí opakovat.');
      if (!Number.isInteger(card.correctIndex) || card.correctIndex < 0 || card.correctIndex >= opts.length) {
        errors.push('Vyber správnou možnost.');
      }
      break;
    }
    case 'truefalse':
      break;
  }
  return errors;
}

/** Rozdělí text štítků „a, b ,c“ na pole bez prázdných a duplicit. */
export function parseTags(value: string): string[] {
  return [...new Set(value.split(',').map((t) => t.trim()).filter(Boolean))];
}
