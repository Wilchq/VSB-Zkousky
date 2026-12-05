import { useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/db';
import { useSubjects, useTopics } from '../../db/hooks';
import type { SubjectScope } from '../../lib/course/kind';
import { CARD_TYPE_LABELS, type CardType } from '../../lib/model';
import { plural, WORDS } from '../../lib/plural';
import { cardClass, inputClass, labelClass } from '../styles';

const ALL_TYPES: CardType[] = ['flashcard', 'mcq', 'truefalse', 'open', 'cloze'];

export interface SetupValue {
  subjectId: string;
  topicIds: string[];
  types: CardType[];
}

/** Společný výběr předmětu, okruhů (a typů karet) pro kvíz a zkušební test. */
export function usePracticeSetup(withTypes: boolean, scope: SubjectScope = 'subjects') {
  const [params] = useSearchParams();
  const subjects = useSubjects(scope);
  const [subjectChoice, setSubjectChoice] = useState<string | null>(params.get('subject'));
  const subjectId = subjectChoice && subjects?.some((s) => s.id === subjectChoice) ? subjectChoice : (subjects?.[0]?.id ?? '');
  const topics = useTopics(subjectId || undefined);
  const [excludedChoice, setExcludedChoice] = useState<Set<string>>(new Set());
  // ?topic= z odkazu „Procvičit“ předvybere jediný okruh, dokud uživatel výběr nezmění.
  const [onlyTopic, setOnlyTopic] = useState<string | null>(params.get('topic'));
  const excludedTopics = useMemo(
    () => (onlyTopic && topics?.some((t) => t.id === onlyTopic) ? new Set(topics.filter((t) => t.id !== onlyTopic).map((t) => t.id)) : excludedChoice),
    [onlyTopic, topics, excludedChoice],
  );
  const setExcludedTopics = (next: Set<string>) => {
    setOnlyTopic(null);
    setExcludedChoice(next);
  };
  const [types, setTypes] = useState<Set<CardType>>(new Set(ALL_TYPES));

  const topicIds = useMemo(() => (topics ?? []).filter((t) => !excludedTopics.has(t.id)).map((t) => t.id), [topics, excludedTopics]);
  const typeList = useMemo(() => ALL_TYPES.filter((t) => types.has(t)), [types]);

  const available = useLiveQuery(async () => {
    if (topicIds.length === 0) return 0;
    const cards = await db.cards.where('topicId').anyOf(topicIds).toArray();
    return withTypes ? cards.filter((c) => typeList.includes(c.type)).length : cards.length;
  }, [topicIds.join(','), typeList.join(','), withTypes]);

  const fields: ReactNode = subjects && (
    <div className={`${cardClass} space-y-5 p-5`}>
      <div>
        <label htmlFor="practice-subject" className={labelClass}>
          Předmět
        </label>
        <select
          id="practice-subject"
          className={inputClass}
          value={subjectId}
          onChange={(e) => {
            setSubjectChoice(e.target.value);
            setExcludedTopics(new Set());
          }}
        >
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {topics && topics.length > 0 && (
        <fieldset>
          <legend className={labelClass}>Okruhy</legend>
          <div className="mb-2 flex gap-3 text-sm">
            <button type="button" className="font-medium text-accent underline" onClick={() => setExcludedTopics(new Set())}>
              Vybrat vše
            </button>
            <button type="button" className="font-medium text-accent underline" onClick={() => setExcludedTopics(new Set(topics.map((t) => t.id)))}>
              Zrušit výběr
            </button>
          </div>
          <div className="grid gap-1 sm:grid-cols-2">
            {topics.map((t) => (
              <label key={t.id} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-surface-2">
                <input
                  type="checkbox"
                  className="size-5 accent-[var(--accent)]"
                  checked={!excludedTopics.has(t.id)}
                  onChange={(e) => {
                    const next = new Set(excludedTopics);
                    if (e.target.checked) next.delete(t.id);
                    else next.add(t.id);
                    setExcludedTopics(next);
                  }}
                />
                {t.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      {withTypes && (
        <fieldset>
          <legend className={labelClass}>Typy otázek</legend>
          <div className="grid gap-1 sm:grid-cols-2">
            {ALL_TYPES.map((t) => (
              <label key={t} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-surface-2">
                <input
                  type="checkbox"
                  className="size-5 accent-[var(--accent)]"
                  checked={types.has(t)}
                  onChange={(e) => {
                    const next = new Set(types);
                    if (e.target.checked) next.add(t);
                    else next.delete(t);
                    setTypes(next);
                  }}
                />
                {CARD_TYPE_LABELS[t]}
                {t === 'flashcard' && <span className="text-xs text-muted">(jako otevřená otázka)</span>}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <p className="text-sm text-muted" aria-live="polite">
        K dispozici: {plural(available ?? 0, WORDS.card)}
      </p>
    </div>
  );

  return { subjects, subjectId, topicIds, types: typeList, available: available ?? 0, fields };
}
