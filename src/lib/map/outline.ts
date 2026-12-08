/**
 * Kompaktní osnova předmětu pro prompt „Nechat Clauda propojit“ (čistá funkce): okruhy, lekce s cílem a pojmy,
 * poznámky s nadpisy ## a ###, uzly z dřívějšího importu (s id) a ručně přidané uzly. U každé položky je odkaz
 * v hranatých závorkách – stejný, jaký přijímá import verze 5 (lib/map/refs).
 */
import type { MapNode } from '../model';
import { compareScriptNotes } from '../script';
import { noteSections, slugify } from '../sections';
import { shortDescription, type SkeletonInput } from './skeleton';
import { lessonRef, noteRef, termRef, topicRef } from './refs';

export interface OutlineInput extends SkeletonInput {
  lessons: readonly (SkeletonInput['lessons'][number] & { sourceKey?: string })[];
  /** Uložené uzly mapy předmětu (importované a ruční). */
  mapNodes: readonly MapNode[];
}

export function buildMapOutline(input: OutlineInput): string {
  const lines: string[] = [`PŘEDMĚT: ${input.subject.name} [predmet]`];
  const seenTerms = new Set<string>();
  const topics = [...input.topics].sort((a, b) => a.order - b.order);
  topics.forEach((topic, i) => {
    lines.push('', `OKRUH ${i + 1}: ${topic.name} [${topicRef(topic.name)}]`);
    const lessons = input.lessons.filter((l) => l.topicId === topic.id).sort((a, b) => a.order - b.order);
    for (const lesson of lessons) {
      const goal = lesson.goals?.[0];
      lines.push(`- Lekce: ${lesson.title} [${lessonRef(lesson.sourceKey ?? lesson.id)}]${goal ? ` – cíl: ${shortDescription(goal, 120)}` : ''}`);
      const terms: string[] = [];
      for (const page of lesson.pages) {
        for (const block of page.blocks) {
          if (block.type !== 'terms') continue;
          for (const t of block.terms) {
            const slug = slugify(t.term);
            if (!slug || seenTerms.has(slug)) continue;
            seenTerms.add(slug);
            terms.push(`${t.term.trim()} [${termRef(slug)}] – ${shortDescription(t.meaning, 90)}`);
          }
        }
      }
      if (terms.length) lines.push(`  - pojmy: ${terms.join('; ')}`);
    }
    const notes = input.notes.filter((n) => n.topicId === topic.id).sort(compareScriptNotes);
    for (const note of notes) {
      const key = note.sourceKey ?? note.id;
      lines.push(`- Poznámka: ${note.title} [${noteRef(key)}]`);
      const seen = new Set<string>();
      for (const s of noteSections(note)) {
        if (!s.slug || s.level === 1 || seen.has(s.slug)) continue;
        seen.add(s.slug);
        lines.push(`${s.level === 2 ? '  - ##' : '    - ###'} ${s.heading} [${noteRef(key, s.slug)}]`);
      }
    }
  });

  const imported = input.mapNodes.filter((n) => n.origin === 'import' && n.sourceKey && !n.deleted);
  if (imported.length) {
    lines.push('', 'UZLY MAPY Z DŘÍVĚJŠÍHO IMPORTU (stejné id = aktualizace, nevytvářej duplikát):');
    for (const n of imported) lines.push(`- ${n.sourceKey}: ${n.title ?? ''}${n.description ? ` – ${shortDescription(n.description, 120)}` : ''}`);
  }
  const manual = input.mapNodes.filter((n) => n.origin === 'manual');
  if (manual.length) {
    lines.push('', 'RUČNĚ PŘIDANÉ UZLY (už v mapě jsou – nevytvářej je znovu):');
    for (const n of manual) lines.push(`- ${n.title ?? ''}`);
  }
  return lines.join('\n');
}
