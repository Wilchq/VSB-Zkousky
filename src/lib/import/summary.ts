import type { PlanCounts } from './merge';
import { pluralWord } from '../plural';

const ADDED = { one: 'Přidána', few: 'Přidány', many: 'Přidáno' };
const UPDATED = { one: 'Aktualizována', few: 'Aktualizovány', many: 'Aktualizováno' };
const NEW_CARDS = { one: 'nová karta', few: 'nové karty', many: 'nových karet' };
const CARDS = { one: 'karta', few: 'karty', many: 'karet' };
const NEW_NOTES = { one: 'nová poznámka', few: 'nové poznámky', many: 'nových poznámek' };
const NEW_LESSONS = { one: 'nová lekce', few: 'nové lekce', many: 'nových lekcí' };
const LESSONS = { one: 'lekce', few: 'lekce', many: 'lekcí' };

/** „Přidáno 12 nových karet do předmětu Biologie“, „Aktualizovány 3 karty v předmětu …“ */
export function describeImportResult(subjectName: string, t: PlanCounts): string {
  const parts: string[] = [];
  if (t.newCards > 0) parts.push(`${pluralWord(t.newCards, ADDED)} ${t.newCards} ${pluralWord(t.newCards, NEW_CARDS)} do předmětu ${subjectName}`);
  if (t.updatedCards > 0) {
    const text = `${t.updatedCards} ${pluralWord(t.updatedCards, CARDS)}`;
    parts.push(parts.length ? `aktualizováno ${text}` : `${pluralWord(t.updatedCards, UPDATED)} ${text} v předmětu ${subjectName}`);
  }
  if (t.newNotes > 0) {
    const text = `${t.newNotes} ${pluralWord(t.newNotes, NEW_NOTES)}`;
    parts.push(parts.length ? `přidáno ${text}` : `${pluralWord(t.newNotes, ADDED)} ${text} do předmětu ${subjectName}`);
  }
  if (t.newLessons > 0) {
    const text = `${t.newLessons} ${pluralWord(t.newLessons, NEW_LESSONS)}`;
    parts.push(parts.length ? `přidáno ${text}` : `${pluralWord(t.newLessons, ADDED)} ${text} do předmětu ${subjectName}`);
  }
  if (t.updatedLessons > 0) {
    const text = `${t.updatedLessons} ${pluralWord(t.updatedLessons, LESSONS)}`;
    parts.push(parts.length ? `aktualizováno ${text}` : `${pluralWord(t.updatedLessons, UPDATED)} ${text} v předmětu ${subjectName}`);
  }
  if (parts.length === 0) return `Předmět ${subjectName} je aktuální, nic nového.`;
  return `${parts.join(', ')}.`;
}
