/**
 * Odkazy na uzly kostry v importu mapy (verze 5) a v osnově pro Clauda – čisté funkce.
 * Odkaz je stabilní klíč z obsahu, ne interní id: `predmet`, `okruh:<slug názvu>`, `lekce:<id ze souboru>`
 * (`lekce:<id>#<stránka>`), `poznamka:<id ze souboru>` (`poznamka:<id>#<slug nadpisu>`), `pojem:<slug>`.
 * Lekce a poznámky bez id ze souboru mají v odkazu interní id.
 */
import type { MapEdgeType, MapLink } from '../model';
import { noteSections, slugify } from '../sections';
import { headingNodeId, lessonNodeId, noteNodeId, subjectNodeId, termNodeId, topicNodeId, type SkeletonInput } from './skeleton';

/** Typy vazeb v souboru (česky) ↔ v aplikaci. */
export const FILE_EDGE_TYPES = {
  obsahuje: 'contains',
  'vede-k': 'leadsTo',
  predpoklad: 'prerequisite',
  priklad: 'example',
  protiklad: 'contrast',
  souvisi: 'related',
} as const satisfies Record<string, MapEdgeType>;

export type FileEdgeType = keyof typeof FILE_EDGE_TYPES;
export const FILE_EDGE_TYPE_NAMES = Object.keys(FILE_EDGE_TYPES) as FileEdgeType[];

/** Odkaz na uzel z osnovy (na rozdíl od id uzlu ze souboru obsahuje dvojtečku). */
export const MAP_REF_PATTERN = /^(predmet|(okruh|lekce|poznamka|pojem):[^\s:]+)$/;

export const isMapRef = (value: string) => MAP_REF_PATTERN.test(value);

export const topicRef = (name: string) => `okruh:${slugify(name) || 'bez-nazvu'}`;
export const lessonRef = (key: string, pageId?: string) => `lekce:${key}${pageId ? `#${pageId}` : ''}`;
export const noteRef = (key: string, slug?: string) => `poznamka:${key}${slug ? `#${slug}` : ''}`;
export const termRef = (slug: string) => `pojem:${slug}`;

export interface RefTarget {
  /** Uzel kostry, na který odkaz ukazuje. */
  nodeId: string;
  /** Odkaz na výklad (pro uzel ze souboru s polem „odkaz“). */
  link?: MapLink;
  topicId?: string;
}

type RefLesson = SkeletonInput['lessons'][number] & { sourceKey?: string };

/**
 * Všechny odkazy, které obsah předmětu nabízí → cíl. Odkaz na stránku lekce a na nadpis ### vede na uzel lekce /
 * poznámky, ale nese přesný odkaz na výklad. Při shodě klíče vyhrává první výskyt.
 */
export function mapRefIndex(input: SkeletonInput & { lessons: readonly RefLesson[] }): Map<string, RefTarget> {
  const out = new Map<string, RefTarget>();
  const add = (ref: string, target: RefTarget) => {
    if (!out.has(ref)) out.set(ref, target);
  };
  add('predmet', { nodeId: subjectNodeId(input.subject.id) });
  for (const topic of input.topics) add(topicRef(topic.name), { nodeId: topicNodeId(topic.id), topicId: topic.id });
  const topicIds = new Set(input.topics.map((t) => t.id));
  for (const lesson of input.lessons) {
    if (!topicIds.has(lesson.topicId)) continue;
    const key = lesson.sourceKey ?? lesson.id;
    const nodeId = lessonNodeId(lesson.id);
    add(lessonRef(key), { nodeId, link: { kind: 'lesson', lessonId: lesson.id }, topicId: lesson.topicId });
    for (const page of lesson.pages) {
      add(lessonRef(key, page.id), { nodeId, link: { kind: 'lesson', lessonId: lesson.id, pageId: page.id }, topicId: lesson.topicId });
      for (const block of page.blocks) {
        if (block.type !== 'terms') continue;
        for (const t of block.terms) {
          const slug = slugify(t.term);
          if (slug) add(termRef(slug), { nodeId: termNodeId(input.subject.id, slug), link: { kind: 'lesson', lessonId: lesson.id, pageId: t.pageId ?? page.id }, topicId: lesson.topicId });
        }
      }
    }
  }
  for (const note of input.notes) {
    if (!topicIds.has(note.topicId)) continue;
    const key = note.sourceKey ?? note.id;
    const nodeId = noteNodeId(note.id);
    add(noteRef(key), { nodeId, link: { kind: 'note', noteId: note.id }, topicId: note.topicId });
    const seen = new Set<string>();
    for (const s of noteSections(note)) {
      if (!s.slug || seen.has(s.slug)) continue;
      seen.add(s.slug);
      add(noteRef(key, s.slug), {
        nodeId: s.level === 2 ? headingNodeId(note.id, s.slug) : nodeId,
        link: { kind: 'note', noteId: note.id, slug: s.slug },
        topicId: note.topicId,
      });
    }
  }
  return out;
}
