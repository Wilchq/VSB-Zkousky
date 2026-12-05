import type { ImportFile } from './format';
import { parseImportText } from './parse';
import { readPackage } from './package';
import { normalizeName } from '../normalize';
import { findCycle } from '../lesson/graph';

/** Samostatný JSON (`text`), nebo balíček jako složka (`files` – balicek.json + obrazky/). */
export type ContentFileInput = { name: string; text: string } | { name: string; files: ReadonlyMap<string, Uint8Array> };

export interface ContentFileReport {
  name: string;
  errors: string[];
  warnings: string[];
  file?: ImportFile;
}

/**
 * Validace souborů ve složce content/: stejné schéma jako import, ale `id` je povinné
 * a musí být unikátní napříč VŠEMI soubory.
 */
export function validateContentFiles(files: readonly ContentFileInput[]): ContentFileReport[] {
  const reports: ContentFileReport[] = files.map((f) => {
    if ('files' in f) {
      const r = readPackage(f.files, { requireIds: true });
      return { name: f.name, errors: [...r.errors], warnings: [...r.warnings], file: r.file };
    }
    const r = parseImportText(f.text, { requireIds: true });
    return { name: f.name, errors: [...r.errors], warnings: [...r.warnings], file: r.data };
  });

  const idOwners = new Map<string, string>();
  const subjectOwners = new Map<string, { name: string; isCourse: boolean }>();
  for (const report of reports) {
    if (!report.file) continue;
    const subjectKey = normalizeName(report.file.predmet);
    const other = subjectOwners.get(subjectKey);
    const isCourse = !!report.file.kurz;
    if (other && other.isCourse !== isCourse) {
      report.errors.push(`„${report.file.predmet}“ je v souboru ${other.name} ${other.isCourse ? 'kurz' : 'předmět'}, tady ${isCourse ? 'kurz' : 'předmět'} – kurz a předmět se nemíchají, použij jiný název.`);
    } else if (other) {
      report.warnings.push(`${isCourse ? 'Kurz' : 'Předmět'} „${report.file.predmet}“ je i v souboru ${other.name} – obsah se sloučí do jednoho ${isCourse ? 'kurzu' : 'předmětu'}.`);
    } else {
      subjectOwners.set(subjectKey, { name: report.name, isCourse });
    }
    for (const topic of report.file.okruhy) {
      const ids = [...(topic.poznamky ?? []).map((n) => n.id), ...(topic.karty ?? []).map((c) => c.id), ...(topic.lekce ?? []).map((l) => l.id)];
      for (const id of ids) {
        if (!id) continue;
        const owner = idOwners.get(id);
        if (owner && owner !== report.name) {
          report.errors.push(`Okruh „${topic.nazev}“: id „${id}“ už je použité v souboru ${owner} (id musí být unikátní napříč všemi soubory).`);
        } else {
          idOwners.set(id, report.name);
        }
      }
    }
  }

  // Kruh v předpokladech lekcí napříč soubory.
  const lessonOwner = new Map<string, ContentFileReport>();
  const edges = new Map<string, string[]>();
  for (const report of reports) {
    for (const topic of report.file?.okruhy ?? []) {
      for (const lesson of topic.lekce ?? []) {
        lessonOwner.set(lesson.id, report);
        edges.set(lesson.id, lesson.predpoklady ?? []);
      }
    }
  }
  const cycle = findCycle(edges);
  if (cycle) {
    const files = [...new Set(cycle.map((id) => lessonOwner.get(id)).filter((r) => !!r))];
    for (const r of files) r.errors.push(`Předpoklady lekcí tvoří kruh napříč soubory: ${cycle.join(' → ')}.`);
  }

  for (const report of reports) if (report.errors.length > 0) report.file = undefined;
  return reports;
}
