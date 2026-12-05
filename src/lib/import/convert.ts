import type { CardContent, Difficulty, LessonBlock, LessonContent, LessonPage } from '../model';
import { importCardText, type ImportBlock, type ImportCard, type ImportLesson } from './format';
import { clozeGapCount } from '../cloze';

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
  return importCardToContents(card, ctx)[0];
}

/**
 * Převod karty z importu na obsahy karet v modelu: doplňovačka dá jednu kartu na každou mezeru
 * (clozeIndex 1…n), ostatní typy právě jednu.
 */
export function importCardToContents(card: ImportCard, ctx: ConvertContext = {}): CardContent[] {
  const rw = ctx.rewrite ?? ((s: string) => s);
  const imageId = card.obrazek ? ctx.imageId?.(card.obrazek.replace(/^\.\//, '')) : undefined;
  const common = {
    question: rw(importCardText(card)),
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
      return [{ ...common, type: 'flashcard', answer: rw(card.odpoved) }];
    case 'open':
      return [{ ...common, type: 'open', answer: rw(card.odpoved) }];
    case 'mcq':
      return [{ ...common, type: 'mcq', options: card.moznosti.map(rw), correctIndex: card.spravna }];
    case 'truefalse':
      return [{ ...common, type: 'truefalse', correctBool: card.spravna }];
    case 'doplnovacka':
      return Array.from({ length: Math.max(1, clozeGapCount(card.text)) }, (_, i) => ({ ...common, type: 'cloze' as const, clozeIndex: i + 1 }));
  }
}

/** Párovací klíč karty doplňovačky: id ze souboru + číslo mezery. */
export function clozeSourceKey(id: string, clozeIndex: number): string {
  return `${id}#${clozeIndex}`;
}

/** Převod bloku lekce z importu (české typy) na model (anglické typy). */
export function importBlockToModel(block: ImportBlock, rw: (s: string) => string = (s) => s): LessonBlock {
  const id = block.id !== undefined ? { id: block.id } : {};
  switch (block.typ) {
    case 'text':
      return { type: 'text', ...id, content: rw(block.obsah) };
    case 'odhadni':
      return { type: 'estimate', ...id, question: rw(block.otazka), reveal: rw(block.odhaleni), ...(block.moznosti && { options: block.moznosti.map(rw) }) };
    case 'proc':
      return { type: 'why', ...id, question: rw(block.otazka), answer: rw(block.odpoved) };
    case 'kontrola': {
      const common = { type: 'check' as const, ...id, question: rw(block.otazka), explanation: rw(block.vysvetleni), required: block.povinna ?? false };
      if (block.druh === 'mcq') return { ...common, kind: 'mcq', options: block.moznosti.map(rw), correctIndex: block.spravna };
      if (block.druh === 'truefalse') return { ...common, kind: 'truefalse', correctBool: block.spravna };
      return { ...common, kind: 'open', answer: rw(block.odpoved) };
    }
    case 'vlastnimi-slovy':
      return { type: 'ownWords', ...id, prompt: rw(block.zadani), model: rw(block.vzor) };
    case 'kroky':
      return {
        type: 'steps',
        ...id,
        ...(block.nadpis?.trim() && { title: rw(block.nadpis.trim()) }),
        ...(block.zadani?.trim() && { intro: rw(block.zadani) }),
        steps: block.kroky.map((k) => ({ content: rw(k.obsah), why: rw(k.proc) })),
      };
    case 'rozbal':
      return { type: 'expand', ...id, title: rw(block.nadpis.trim()), content: rw(block.obsah) };
    case 'pomucka':
      return { type: 'mnemonic', ...id, content: rw(block.obsah) };
    case 'hacek':
      return { type: 'hook', ...id, content: rw(block.obsah) };
    case 'shrnuti':
      return { type: 'summary', ...id, points: block.body.map(rw) };
    case 'pojmy':
      return { type: 'terms', ...id, terms: block.pojmy.map((t) => ({ term: rw(t.pojem.trim()), meaning: rw(t.vyznam), ...(t.stranka && { pageId: t.stranka }) })) };
    case 'ukol':
      return { type: 'task', ...id, prompt: rw(block.zadani), ...(block.napoveda?.trim() && { hint: rw(block.napoveda) }), solution: rw(block.reseni) };
  }
}

/** Id stránek: ze souboru, jinak „s<pořadí>“ (unikátní v lekci). */
export function assignPageIds(ids: readonly (string | undefined)[]): string[] {
  const taken = new Set(ids.filter((x): x is string => !!x));
  return ids.map((id, i) => {
    if (id) return id;
    let candidate = `s${i + 1}`;
    for (let n = 2; taken.has(candidate); n++) candidate = `s${i + 1}-${n}`;
    taken.add(candidate);
    return candidate;
  });
}

/** Převod lekce z importu na obsah lekce v modelu (vazby na jiné lekce řeší plán sloučení). */
export function importLessonToContent(lesson: ImportLesson, ctx: Pick<ConvertContext, 'rewrite'> = {}): LessonContent {
  const rw = ctx.rewrite ?? ((s: string) => s);
  const pageIds = assignPageIds(lesson.stranky.map((p) => p.id));
  return {
    title: lesson.nazev.trim(),
    goals: lesson.cil.map((g) => rw(g.trim())),
    ...(lesson.proc?.trim() && { reason: rw(lesson.proc.trim()) }),
    ...(lesson.minuty !== undefined && { minutes: lesson.minuty }),
    difficulty: (lesson.obtiznost ?? 2) as Difficulty,
    ...(lesson.styl && { style: lesson.styl }),
    ...(lesson.zdroj?.trim() && { source: lesson.zdroj.trim() }),
    pages: lesson.stranky.map(
      (p, i): LessonPage => ({
        id: pageIds[i],
        ...(p.nadpis?.trim() && { title: p.nadpis.trim() }),
        blocks: p.bloky.map((b) => importBlockToModel(b, rw)),
      }),
    ),
  };
}
