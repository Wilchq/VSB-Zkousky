import { markdownImages } from '../images';
import { importCardText, type ImportBlock, type ImportCard, type ImportFile } from './format';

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
  const texts = [importCardText(card), card.vysvetleni ?? ''];
  if (card.typ === 'flashcard' || card.typ === 'open') texts.push(card.odpoved);
  if (card.typ === 'mcq') texts.push(...card.moznosti);
  return texts;
}

function blockTexts(block: ImportBlock): string[] {
  switch (block.typ) {
    case 'text':
    case 'pomucka':
    case 'hacek':
      return [block.obsah];
    case 'odhadni':
      return [block.otazka, block.odhaleni, ...(block.moznosti ?? [])];
    case 'proc':
      return [block.otazka, block.odpoved];
    case 'kontrola':
      return [block.otazka, block.vysvetleni, ...(block.druh === 'mcq' ? block.moznosti : []), ...(block.druh === 'open' ? [block.odpoved] : [])];
    case 'vlastnimi-slovy':
      return [block.zadani, block.vzor];
    case 'kroky':
      return [block.nadpis ?? '', block.zadani ?? '', ...block.kroky.flatMap((k) => [k.obsah, k.proc])];
    case 'rozbal':
      return [block.nadpis, block.obsah];
    case 'shrnuti':
      return block.body;
    case 'pojmy':
      return block.pojmy.flatMap((t) => [t.pojem, t.vyznam]);
    case 'ukol':
      return [block.zadani, block.napoveda ?? '', block.reseni];
  }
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
    for (const lesson of topic.lekce ?? []) {
      const add = (text: string, where: string) => {
        for (const img of markdownImages(text)) if (isPackageTarget(img.target)) refs.push({ path: img.target, location: where });
      };
      const l = `${t}, lekce „${lesson.nazev}“`;
      for (const text of [...lesson.cil, lesson.proc ?? '']) add(text, l);
      lesson.stranky.forEach((page, i) => {
        for (const block of page.bloky) for (const text of blockTexts(block)) add(text, `${l}, stránka ${i + 1}`);
      });
    }
  }
  return refs;
}

export const IMAGES_NEED_PACKAGE_ERROR = 'Tento materiál obsahuje obrázky – importuj celý balíček .zip.';
