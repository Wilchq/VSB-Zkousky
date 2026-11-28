import type { CardContent } from '../model';
import type { ImportCard } from './format';

/** Převod karty z importního formátu na obsah karty v modelu. */
export function importCardToContent(card: ImportCard): CardContent {
  const common = {
    question: card.otazka,
    explanation: card.vysvetleni,
    tags: card.stitky ?? [],
  };
  switch (card.typ) {
    case 'flashcard':
      return { ...common, type: 'flashcard', answer: card.odpoved };
    case 'open':
      return { ...common, type: 'open', answer: card.odpoved };
    case 'mcq':
      return { ...common, type: 'mcq', options: card.moznosti, correctIndex: card.spravna };
    case 'truefalse':
      return { ...common, type: 'truefalse', correctBool: card.spravna };
  }
}
