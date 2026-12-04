import { useMemo, useState } from 'react';
import { db } from '../db/db';
import { applyMergePlan, loadExistingForMerge } from '../db/repo/import';
import { DELIMITER_LABELS, parseCsvCards } from '../lib/csv';
import type { ImportCard } from '../lib/import/format';
import { buildMergePlan } from '../lib/import/merge';
import { parseCardListText } from '../lib/import/parse';
import { clozeGapCount } from '../lib/cloze';
import { describeImportResult } from '../lib/import/summary';
import type { Subject, Topic } from '../lib/model';
import { plural, WORDS } from '../lib/plural';
import { toast } from '../store/toast';
import { MessageList } from './ImportPreview';
import { Modal } from './Modal';
import { buttonClass, inputClass, labelClass } from './styles';

type Mode = 'lines' | 'json';

interface BulkAddDialogProps {
  open: boolean;
  onClose: () => void;
  subject: Subject;
  topic: Topic;
}

/** Hromadné přidání karet do okruhu: řádky „otázka ; odpověď“ nebo JSON s polem „karty“. */
export function BulkAddDialog(props: BulkAddDialogProps) {
  return (
    <Modal open={props.open} onClose={props.onClose} title={`Hromadně přidat karty – ${props.topic.name}`} wide>
      {props.open && <BulkAddForm {...props} />}
    </Modal>
  );
}

function BulkAddForm({ onClose, subject, topic }: BulkAddDialogProps) {
  const [mode, setMode] = useState<Mode>('lines');
  const [lines, setLines] = useState('');
  const [json, setJson] = useState('');
  const [jsonErrors, setJsonErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const linesResult = useMemo(() => (lines.trim() ? parseCsvCards(lines) : null), [lines]);
  const jsonResult = useMemo(() => (json.trim() ? parseCardListText(json) : null), [json]);

  const cards: ImportCard[] = mode === 'lines' ? (linesResult?.cards ?? []) : (jsonResult?.data ?? []);
  const warnings = mode === 'lines' ? (linesResult?.warnings ?? []) : (jsonResult?.warnings ?? []);

  async function submit() {
    if (mode === 'json' && jsonResult && jsonResult.errors.length > 0) {
      setJsonErrors(jsonResult.errors);
      return;
    }
    if (cards.length === 0) return;
    setBusy(true);
    try {
      const plan = buildMergePlan({ verze: 1, predmet: subject.name, okruhy: [{ nazev: topic.name, karty: cards }] }, await loadExistingForMerge(db), {
        targetSubjectId: subject.id,
      });
      const result = await applyMergePlan(db, plan, Date.now());
      toast(describeImportResult(subject.name, result.totals), 'success');
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div role="tablist" aria-label="Způsob zadání" className="mb-4 flex gap-1 rounded-xl bg-surface-2 p-1">
        {(
          [
            ['lines', 'Řádky otázka ; odpověď'],
            ['json', 'JSON s kartami'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            onClick={() => setMode(id)}
            className={`min-h-10 flex-1 rounded-lg px-2 text-sm font-semibold ${mode === id ? 'bg-surface shadow-sm' : 'text-muted hover:text-text'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'lines' ? (
        <>
          <label htmlFor="bulk-lines" className={labelClass}>
            Jedna karta na řádek: <span className="font-normal">otázka ; odpověď ; vysvětlení (nepovinné)</span>
          </label>
          <textarea
            id="bulk-lines"
            className={`${inputClass} min-h-48 font-mono text-sm`}
            placeholder={'Co je mitochondrie? ; Organela buněčného dýchání\nCo je ribozom? ; Místo syntézy bílkovin'}
            value={lines}
            onChange={(e) => setLines(e.target.value)}
          />
          <p className="mt-2 text-sm font-medium" aria-live="polite">
            {linesResult
              ? `${plural(linesResult.cards.length, WORDS.card)} · oddělovač: ${DELIMITER_LABELS[linesResult.delimiter]}${linesResult.hasHeader ? ' · první řádek je hlavička' : ''}`
              : 'Zatím žádné karty.'}
          </p>
        </>
      ) : (
        <>
          <label htmlFor="bulk-json" className={labelClass}>
            JSON jen s kartami: <code className="font-normal">{'{ "karty": [ … ] }'}</code> nebo rovnou pole <code className="font-normal">[ … ]</code>
          </label>
          <textarea
            id="bulk-json"
            className={`${inputClass} min-h-48 font-mono text-sm`}
            spellCheck={false}
            value={json}
            onChange={(e) => {
              setJson(e.target.value);
              setJsonErrors([]);
            }}
          />
          <p className="mt-2 text-sm font-medium" aria-live="polite">
            {jsonResult
              ? jsonResult.errors.length > 0
                ? `Chyb: ${jsonResult.errors.length}`
                : plural(cards.reduce((n, c) => n + (c.typ === 'doplnovacka' ? clozeGapCount(c.text) : 1), 0), WORDS.card)
              : 'Zatím žádné karty.'}
          </p>
          <div className="mt-3">
            <MessageList title="Chyby" items={jsonErrors} tone="error" />
          </div>
        </>
      )}

      {warnings.length > 0 && (
        <div className="mt-3">
          <MessageList title="Upozornění" items={warnings} tone="warning" />
        </div>
      )}

      <p className="mt-3 text-sm text-muted">Karty se stejnou otázkou, které už v okruhu jsou, se jen aktualizují – nevzniknou duplikáty.</p>

      <div className="mt-5 flex justify-end gap-2">
        <button type="button" className={buttonClass('secondary')} onClick={onClose}>
          Zrušit
        </button>
        <button type="button" className={buttonClass('primary')} disabled={busy || cards.length === 0} onClick={() => void submit()}>
          Přidat {cards.length > 0 ? plural(cards.length, WORDS.card) : 'karty'}
        </button>
      </div>
    </div>
  );
}
