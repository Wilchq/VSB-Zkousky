import type { CardContent } from '../model';
import type { ImportCard } from './format';

export interface ConvertContext {
  /** Přepíše cesty obrázků v Markdownu (obrazky/x.webp → obrazek:<id>). */
  rewrite?: (markdown: string) => string;
  /** Id uloženého obrázku pro cestu v balíčku. */
  imageId?: (path: string) => string | undefined;
  /** Popis obrázku z galerie okruhu (záložní alt obrázku karty). */
  galleryCaption?: (path: string) => string | undefined;
}

export const DEFAULT_CARD_IMAGE_ALT = 'Obrázek k otázce';

/** Převod karty z importního formátu na obsah karty v modelu. */
export function importCardToContent(card: ImportCard, ctx: ConvertContext = {}): CardContent {
  const rw = ctx.rewrite ?? ((s: string) => s);
  const imageId = card.obrazek ? ctx.imageId?.(card.obrazek.replace(/^\.\//, '')) : undefined;
  const common = {
    question: rw(card.otazka),
    explanation: card.vysvetleni !== undefined ? rw(card.vysvetleni) : undefined,
    tags: card.stitky ?? [],
    ...(card.zdroj?.trim() && { source: card.zdroj.trim() }),
    ...(imageId && {
      image: {
        imageId,
        alt: card.obrazekPopis?.trim() || ctx.galleryCaption?.(card.obrazek ?? '') || DEFAULT_CARD_IMAGE_ALT,
      },
    }),
  };
  switch (card.typ) {
    case 'flashcard':
      return { ...common, type: 'flashcard', answer: rw(card.odpoved) };
    case 'open':
      return { ...common, type: 'open', answer: rw(card.odpoved) };
    case 'mcq':
      return { ...common, type: 'mcq', options: card.moznosti.map(rw), correctIndex: card.spravna };
    case 'truefalse':
      return { ...common, type: 'truefalse', correctBool: card.spravna };
  }
}
