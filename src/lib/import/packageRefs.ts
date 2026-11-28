import { markdownImages } from '../images';
import type { ImportCard, ImportFile } from './format';

export interface PackageImageRef {
  /** Cesta v balíčku, např. obrazky/bunka.webp */
  path: string;
  /** Místo výskytu pro hlášky, např. „Okruh „Buňka“, poznámka „Stavba buňky““. */
  location: string;
}

/** Cíl obrázku v Markdownu, který odkazuje do balíčku (ne na internet ani na uložený obrázek). */
export function isPackageTarget(target: string): boolean {
  return !/^(obrazek:|https?:|data:|blob:)/i.test(target);
}

function cardTexts(card: ImportCard): string[] {
  const texts = [card.otazka, card.vysvetleni ?? ''];
  if (card.typ === 'flashcard' || card.typ === 'open') texts.push(card.odpoved);
  if (card.typ === 'mcq') texts.push(...card.moznosti);
  return texts;
}

/** Všechny odkazy na soubory obrázků v balíčku (galerie, obrázky karet, Markdown). */
export function collectPackageImageRefs(file: ImportFile): PackageImageRef[] {
  const refs: PackageImageRef[] = [];
  for (const topic of file.okruhy) {
    const t = `Okruh „${topic.nazev}“`;
    for (const img of topic.obrazky ?? []) refs.push({ path: img.soubor, location: `${t}, galerie` });
    for (const note of topic.poznamky ?? []) {
      for (const img of markdownImages(note.obsah)) {
        if (isPackageTarget(img.target)) refs.push({ path: img.target, location: `${t}, poznámka „${note.nadpis}“` });
      }
    }
    (topic.karty ?? []).forEach((card, i) => {
      const where = `${t}, karta ${i + 1}`;
      if (card.obrazek) refs.push({ path: card.obrazek, location: where });
      for (const text of cardTexts(card)) {
        for (const img of markdownImages(text)) {
          if (isPackageTarget(img.target)) refs.push({ path: img.target, location: where });
        }
      }
    });
  }
  return refs;
}

export const IMAGES_NEED_PACKAGE_ERROR = 'Tento materiál obsahuje obrázky – importuj celý balíček .zip.';
