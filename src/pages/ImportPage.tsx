import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ClipboardPaste, FileUp, HelpCircle, RotateCcw } from 'lucide-react';
import { canReadClipboard, readClipboard, readFileBytes } from '../components/browser';
import { ImportPreview, MessageList } from '../components/ImportPreview';
import { PageHeader } from '../components/PageHeader';
import { buttonClass, cardClass, inputClass, labelClass } from '../components/styles';
import { db } from '../db/db';
import { useSubjects, useTopics } from '../db/hooks';
import { applyMergePlan, loadExistingForMerge, type ApplyResult } from '../db/repo/import';
import { decodeCsvBytes, DELIMITER_LABELS, parseCsvCards } from '../lib/csv';
import type { ImportCard, ImportFile } from '../lib/import/format';
import { buildMergePlan, planHasChanges, type MergePlan } from '../lib/import/merge';
import { parseImportText } from '../lib/import/parse';
import { describeImportResult } from '../lib/import/summary';
import { plural, WORDS } from '../lib/plural';
import { toast } from '../store/toast';

type Source = 'paste' | 'file';
const NEW = '__new__';
const BY_FILE = '__file__';

interface CsvState {
  fileName: string;
  cards: ImportCard[];
  info: string;
  warnings: string[];
}

/** Každá navigace na Import (i na stejnou adresu) začne s čistým formulářem. */
export default function ImportPageRoute() {
  const location = useLocation();
  return <ImportPage key={location.key} />;
}

function ImportPage() {
  const [params] = useSearchParams();
  const subjects = useSubjects();
  const [source, setSource] = useState<Source>('paste');
  const [text, setText] = useState('');
  const [csv, setCsv] = useState<CsvState | null>(null);
  const [jsonFileName, setJsonFileName] = useState('');
  const [targetSubject, setTargetSubject] = useState<string>(params.get('subject') ?? BY_FILE);
  const [csvSubject, setCsvSubject] = useState<string>(params.get('subject') ?? NEW);
  const [csvSubjectName, setCsvSubjectName] = useState('');
  const [csvTopic, setCsvTopic] = useState<string>(NEW);
  const [csvTopicName, setCsvTopicName] = useState('');
  const csvTopics = useTopics(csvSubject === NEW ? undefined : csvSubject);

  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [plan, setPlan] = useState<MergePlan | null>(null);
  const [done, setDone] = useState<ApplyResult | null>(null);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const subjectOptions = useMemo(() => subjects ?? [], [subjects]);

  // Ctrl+V mimo textové pole vloží JSON ze schránky a rovnou ho zkontroluje.
  const pasteRef = useRef<(text: string) => void>(() => {});
  useEffect(() => {
    pasteRef.current = (pasted: string) => {
      setSource('paste');
      setText(pasted);
      void checkJson(pasted);
    };
  });
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable)) return;
      const pasted = e.clipboardData?.getData('text/plain');
      if (!pasted?.trim()) return;
      e.preventDefault();
      pasteRef.current(pasted);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);

  function resetResult() {
    setErrors([]);
    setWarnings([]);
    setPlan(null);
    setDone(null);
  }

  async function makePlan(file: ImportFile, target?: string) {
    const existing = await loadExistingForMerge(db);
    setPlan(buildMergePlan(file, existing, { targetSubjectId: target }));
  }

  async function checkJson(input: string, target: string = targetSubject) {
    resetResult();
    const result = parseImportText(input);
    setErrors(result.errors);
    setWarnings(result.warnings);
    if (result.data) await makePlan(result.data, target === BY_FILE ? undefined : target);
  }

  function changeTarget(value: string) {
    setTargetSubject(value);
    if (plan || errors.length || warnings.length) void checkJson(text, value);
  }

  async function checkCsv() {
    if (!csv) return;
    resetResult();
    const problems: string[] = [];
    const subject = subjectOptions.find((s) => s.id === csvSubject);
    const subjectName = subject?.name ?? csvSubjectName.trim();
    const topic = csvTopics?.find((t) => t.id === csvTopic);
    const topicName = topic?.name ?? csvTopicName.trim();
    if (!subjectName) problems.push('Vyber předmět, nebo napiš název nového.');
    if (!topicName) problems.push('Vyber okruh, nebo napiš název nového.');
    if (csv.cards.length === 0) problems.push('V souboru nejsou žádné karty (řádky „otázka;odpověď“).');
    setWarnings(csv.warnings);
    if (problems.length) {
      setErrors(problems);
      return;
    }
    await makePlan({ verze: 1, predmet: subjectName, okruhy: [{ nazev: topicName, karty: csv.cards }] }, subject?.id);
  }

  async function onFile(file: File) {
    resetResult();
    setCsv(null);
    setJsonFileName('');
    const bytes = await readFileBytes(file);
    if (/\.(csv|tsv|txt)$/i.test(file.name)) {
      const { text: decoded, encoding } = decodeCsvBytes(bytes);
      const parsed = parseCsvCards(decoded);
      const info = [
        plural(parsed.cards.length, WORDS.card),
        `oddělovač: ${DELIMITER_LABELS[parsed.delimiter]}`,
        parsed.hasHeader ? 's hlavičkou' : 'bez hlavičky',
        encoding === 'windows-1250' ? 'kódování windows-1250 (český Excel) – text byl převeden' : 'kódování UTF-8',
      ].join(' · ');
      if (encoding === 'windows-1250') toast('Soubor byl v kódování windows-1250 (český Excel) – převedl jsem ho.', 'info');
      setCsv({ fileName: file.name, cards: parsed.cards, info, warnings: parsed.warnings });
    } else {
      const { text: decoded } = decodeCsvBytes(bytes);
      setJsonFileName(file.name);
      setText(decoded);
      await checkJson(decoded);
    }
  }

  async function doImport() {
    if (!plan) return;
    setBusy(true);
    try {
      const result = await applyMergePlan(db, plan, Date.now());
      setDone(result);
      setPlan(null);
      toast(describeImportResult(result.subjectName, result.totals), 'success');
    } catch (e) {
      setErrors([`Import se nepodařil, nic se nezměnilo: ${e instanceof Error ? e.message : String(e)}`]);
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <>
        <PageHeader title="Import dokončen" />
        <div className={`${cardClass} p-5`}>
          <p className="text-lg font-semibold">{describeImportResult(done.subjectName, done.totals)}</p>
          <p className="mt-1 text-muted">
            Celkem v importu: {plural(done.totals.newCards + done.totals.updatedCards + done.totals.unchangedCards, WORDS.card)},{' '}
            {plural(done.totals.newNotes + done.totals.updatedNotes + done.totals.unchangedNotes, WORDS.note)}.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to={`/learn?subject=${done.subjectId}`} className={buttonClass('primary', 'lg')}>
              Začít se učit
            </Link>
            <Link to={`/subjects/${done.subjectId}`} className={buttonClass('secondary', 'lg')}>
              Zobrazit předmět
            </Link>
          </div>
        </div>
        <button
          type="button"
          className={buttonClass('ghost', 'md', 'mt-4')}
          onClick={() => {
            resetResult();
            setText('');
            setCsv(null);
          }}
        >
          <RotateCcw size={18} aria-hidden="true" />
          Importovat další
        </button>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Import"
        description="Vlož JSON z chatu s Claudem (stačí Ctrl+V kdekoli na stránce), nebo nahraj soubor JSON či CSV."
        actions={
          <Link to="/import/help" className={buttonClass('secondary', 'sm')}>
            <HelpCircle size={16} aria-hidden="true" />
            Nápověda a prompt pro AI
          </Link>
        }
      />

      <div role="tablist" aria-label="Zdroj importu" className="mb-4 flex gap-1 rounded-xl bg-surface-2 p-1">
        {(
          [
            ['paste', 'Vložit JSON'],
            ['file', 'Soubor (JSON / CSV)'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={source === id}
            onClick={() => {
              setSource(id);
              resetResult();
            }}
            className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${source === id ? 'bg-surface shadow-sm' : 'text-muted hover:text-text'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {source === 'paste' ? (
        <div className="space-y-3">
          <label htmlFor="import-json" className={labelClass}>
            Vlož JSON
          </label>
          <textarea
            id="import-json"
            className={`${inputClass} min-h-56 font-mono text-sm`}
            placeholder={'{\n  "verze": 1,\n  "predmet": "…",\n  "okruhy": [ … ]\n}'}
            value={text}
            spellCheck={false}
            onChange={(e) => {
              setText(e.target.value);
              if (plan || errors.length) resetResult();
            }}
          />
          <div className="flex flex-wrap gap-2">
            {canReadClipboard() && (
              <button
                type="button"
                className={buttonClass('secondary')}
                onClick={async () => {
                  const clip = await readClipboard();
                  if (clip === null) toast('Prohlížeč nepovolil čtení schránky – vlož text ručně (dlouhé podržení → Vložit).', 'error');
                  else {
                    setText(clip);
                    await checkJson(clip);
                  }
                }}
              >
                <ClipboardPaste size={18} aria-hidden="true" />
                Vložit ze schránky
              </button>
            )}
            <button type="button" className={buttonClass('primary')} disabled={!text.trim()} onClick={() => void checkJson(text)}>
              Zkontrolovat
            </button>
          </div>
          <TargetSubjectSelect value={targetSubject} onChange={changeTarget} subjects={subjectOptions} />
        </div>
      ) : (
        <div className="space-y-4">
          <div className={`${cardClass} p-4`}>
            <input
              ref={fileInput}
              type="file"
              accept=".json,.csv,.tsv,.txt,application/json,text/csv"
              className="sr-only"
              id="import-file"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onFile(f);
                e.target.value = '';
              }}
            />
            <label htmlFor="import-file" className={buttonClass('primary', 'md', 'cursor-pointer')}>
              <FileUp size={18} aria-hidden="true" />
              Vybrat soubor
            </label>
            <p className="mt-2 text-sm text-muted">
              JSON ve formátu aplikace, nebo CSV „otázka;odpověď[;vysvětlení]“ (oddělovač středník, čárka i tabulátor).
            </p>
            {jsonFileName && <p className="mt-2 text-sm font-medium">Soubor: {jsonFileName}</p>}
          </div>

          {jsonFileName && <TargetSubjectSelect value={targetSubject} onChange={changeTarget} subjects={subjectOptions} />}

          {csv && (
            <div className={`${cardClass} space-y-4 p-4`}>
              <div>
                <p className="font-semibold">{csv.fileName}</p>
                <p className="text-sm text-muted">{csv.info}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="csv-subject" className={labelClass}>
                    Předmět
                  </label>
                  <select
                    id="csv-subject"
                    className={inputClass}
                    value={csvSubject}
                    onChange={(e) => {
                      setCsvSubject(e.target.value);
                      setCsvTopic(NEW);
                      resetResult();
                    }}
                  >
                    <option value={NEW}>+ Nový předmět…</option>
                    {subjectOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  {csvSubject === NEW && (
                    <input
                      className={`${inputClass} mt-2`}
                      placeholder="Název nového předmětu"
                      aria-label="Název nového předmětu"
                      value={csvSubjectName}
                      onChange={(e) => setCsvSubjectName(e.target.value)}
                    />
                  )}
                </div>
                <div>
                  <label htmlFor="csv-topic" className={labelClass}>
                    Okruh
                  </label>
                  <select id="csv-topic" className={inputClass} value={csvTopic} onChange={(e) => setCsvTopic(e.target.value)}>
                    <option value={NEW}>+ Nový okruh…</option>
                    {(csvTopics ?? []).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  {csvTopic === NEW && (
                    <input
                      className={`${inputClass} mt-2`}
                      placeholder="Název nového okruhu"
                      aria-label="Název nového okruhu"
                      value={csvTopicName}
                      onChange={(e) => setCsvTopicName(e.target.value)}
                    />
                  )}
                </div>
              </div>
              <button type="button" className={buttonClass('primary')} onClick={() => void checkCsv()}>
                Zkontrolovat
              </button>
            </div>
          )}
        </div>
      )}

      <div className="mt-6 space-y-4" aria-live="polite">
        <MessageList title="Chyby – import nelze provést" items={errors} tone="error" />
        <MessageList title="Upozornění" items={warnings} tone="warning" />
        {plan && (
          <>
            <h2 className="text-lg font-bold">Náhled importu</h2>
            <ImportPreview plan={plan} />
            {planHasChanges(plan) ? (
              <button type="button" className={buttonClass('primary', 'lg', 'w-full sm:w-auto')} disabled={busy} onClick={() => void doImport()}>
                Importovat
              </button>
            ) : (
              <p className="rounded-xl bg-surface-2 p-4 font-medium">Vše už v aplikaci je – není co importovat.</p>
            )}
          </>
        )}
      </div>
    </>
  );
}

function TargetSubjectSelect({
  value,
  onChange,
  subjects,
}: {
  value: string;
  onChange: (v: string) => void;
  subjects: { id: string; name: string }[];
}) {
  if (subjects.length === 0) return null;
  return (
    <div>
      <label htmlFor="target-subject" className={labelClass}>
        Kam importovat
      </label>
      <select
        id="target-subject"
        className={inputClass}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value={BY_FILE}>Podle názvu předmětu v souboru</option>
        {subjects.map((s) => (
          <option key={s.id} value={s.id}>
            Do předmětu „{s.name}“
          </option>
        ))}
      </select>
    </div>
  );
}
