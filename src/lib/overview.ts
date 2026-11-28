import { readinessPercent, statusBreakdown, type StatusBreakdown } from './cardStatus';
import type { ReviewState, Subject, Topic } from './model';

export interface SubjectOverview {
  subject: Subject;
  topicCount: number;
  breakdown: StatusBreakdown;
  readiness: number;
}

/** Přehled předmětů: počty okruhů, rozpad stavů karet a připravenost. */
export function buildSubjectOverviews(
  subjects: readonly Subject[],
  topics: readonly Topic[],
  cards: readonly { id: string; topicId: string }[],
  states: ReadonlyMap<string, ReviewState>,
): SubjectOverview[] {
  const topicToSubject = new Map(topics.map((t) => [t.id, t.subjectId]));
  const cardsBySubject = new Map<string, string[]>();
  for (const c of cards) {
    const sid = topicToSubject.get(c.topicId);
    if (!sid) continue;
    const list = cardsBySubject.get(sid) ?? [];
    list.push(c.id);
    cardsBySubject.set(sid, list);
  }
  return subjects.map((subject) => {
    const breakdown = statusBreakdown(cardsBySubject.get(subject.id) ?? [], states);
    return {
      subject,
      topicCount: topics.filter((t) => t.subjectId === subject.id).length,
      breakdown,
      readiness: readinessPercent(breakdown),
    };
  });
}
