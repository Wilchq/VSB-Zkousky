/**
 * Automatická kostra mapy ze struktury předmětu (čistá funkce): předmět → okruhy → lekce a poznámky
 * → pojmy z bloků „pojmy“ a nadpisy ## poznámek; vazby „předpoklad“ z předpokladů lekcí.
 * Id uzlů jsou odvozená z id obsahu, takže kostra jde kdykoli přepočítat a uložené úpravy k ní sedí.
 */
import type { LessonBlock } from '../model';
import { compareScriptNotes } from '../script';
import { noteSections, slugify } from '../sections';
import { autoEdgeId, type GraphEdge, type GraphNode, type MapGraph } from './graph';

export interface SkeletonInput {
  subject: { id: string; name: string };
  topics: readonly { id: string; name: string; order: number }[];
  lessons: readonly {
    id: string;
    topicId: string;
    order: number;
    title: string;
    goals?: readonly string[];
    prerequisites: readonly string[];
    pages: readonly { id: string; blocks: readonly LessonBlock[] }[];
  }[];
  notes: readonly { id: string; topicId: string; title: string; content: string; sourceKey?: string }[];
}

export const subjectNodeId = (subjectId: string) => `a:s:${subjectId}`;
export const topicNodeId = (topicId: string) => `a:t:${topicId}`;
export const lessonNodeId = (lessonId: string) => `a:l:${lessonId}`;
export const noteNodeId = (noteId: string) => `a:n:${noteId}`;
export const headingNodeId = (noteId: string, slug: string) => `a:h:${noteId}:${slug}`;
export const termNodeId = (subjectId: string, slug: string) => `a:p:${subjectId}:${slug}`;

/** První věta (nejvýš ~160 znaků) jako krátký popis uzlu. */
export function shortDescription(text: string, max = 160): string {
  const plain = text
    .replace(/\$\$?([^$]*)\$\$?/g, '$1')
    .replace(/[*_`#>]+/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  const sentence = plain.match(/^.+?[.!?](\s|$)/)?.[0].trim() ?? plain;
  return sentence.length > max ? `${sentence.slice(0, max - 1).trimEnd()}…` : sentence;
}

export function buildSkeleton(input: SkeletonInput): MapGraph {
  const { subject } = input;
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const ids = new Set<string>();
  const addNode = (n: GraphNode) => {
    if (ids.has(n.id)) return false;
    ids.add(n.id);
    nodes.push(n);
    return true;
  };
  const addEdge = (from: string, to: string, type: GraphEdge['type'], label?: string) => {
    const id = autoEdgeId(type, from, to);
    if (from === to || edges.some((e) => e.id === id)) return;
    edges.push({ id, origin: 'auto', from, to, type, ...(label ? { label } : {}) });
  };

  const root = subjectNodeId(subject.id);
  addNode({ id: root, kind: 'subject', origin: 'auto', title: subject.name });

  const topics = [...input.topics].sort((a, b) => a.order - b.order);
  const topicIds = new Set(topics.map((t) => t.id));
  const lessonIds = new Set(input.lessons.map((l) => l.id));
  for (const topic of topics) {
    const tid = topicNodeId(topic.id);
    addNode({ id: tid, kind: 'topic', origin: 'auto', title: topic.name, topicId: topic.id });
    addEdge(root, tid, 'contains');

    const lessons = input.lessons.filter((l) => l.topicId === topic.id).sort((a, b) => a.order - b.order);
    for (const lesson of lessons) {
      const lid = lessonNodeId(lesson.id);
      const goal = lesson.goals?.[0];
      addNode({
        id: lid,
        kind: 'lesson',
        origin: 'auto',
        title: lesson.title,
        ...(goal ? { description: shortDescription(`Po lekci umíš: ${goal}`) } : {}),
        topicId: topic.id,
        link: { kind: 'lesson', lessonId: lesson.id },
      });
      addEdge(tid, lid, 'contains');
      for (const page of lesson.pages) {
        for (const block of page.blocks) {
          if (block.type !== 'terms') continue;
          for (const t of block.terms) {
            const slug = slugify(t.term);
            if (!slug) continue;
            const id = termNodeId(subject.id, slug);
            addNode({
              id,
              kind: 'term',
              origin: 'auto',
              title: t.term.trim(),
              description: shortDescription(t.meaning),
              topicId: topic.id,
              link: { kind: 'lesson', lessonId: lesson.id, pageId: t.pageId ?? page.id },
            });
            addEdge(lid, id, 'contains');
          }
        }
      }
    }

    const notes = input.notes.filter((n) => n.topicId === topic.id).sort(compareScriptNotes);
    for (const note of notes) {
      const nid = noteNodeId(note.id);
      const sections = noteSections(note);
      addNode({ id: nid, kind: 'note', origin: 'auto', title: note.title, topicId: topic.id, link: { kind: 'note', noteId: note.id } });
      addEdge(tid, nid, 'contains');
      for (const s of sections) {
        if (s.level !== 2 || !s.slug) continue;
        const hid = headingNodeId(note.id, s.slug);
        if (addNode({ id: hid, kind: 'heading', origin: 'auto', title: s.heading, topicId: topic.id, link: { kind: 'note', noteId: note.id, slug: s.slug } })) {
          addEdge(nid, hid, 'contains');
        }
      }
    }
  }

  // Předpoklady lekcí (jen mezi lekcemi, které v kostře jsou).
  for (const lesson of input.lessons) {
    if (!topicIds.has(lesson.topicId)) continue;
    for (const pre of lesson.prerequisites) {
      if (lessonIds.has(pre)) addEdge(lessonNodeId(pre), lessonNodeId(lesson.id), 'prerequisite');
    }
  }
  return { nodes, edges };
}
