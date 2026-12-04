import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, Plus, Save, Trash2 } from 'lucide-react';
import { db } from '../db/db';
import { deleteLesson } from '../db/repo/content';
import { saveLesson } from '../db/repo/lessons';
import { BackLink } from '../components/BackLink';
import { EmptyState } from '../components/EmptyState';
import { PageFallback } from '../components/Layout';
import { Markdown } from '../components/Markdown';
import { currentTime } from '../components/clock';
import { buttonClass, cardClass, inputClass, labelClass } from '../components/styles';
import { lessonUrl } from '../components/book/links';
import { BlockView } from '../components/reader/BlockView';
import { BLOCK_LABELS } from '../components/reader/blockLabels';
import { BlockEditor } from '../components/lessonEditor/BlockEditor';
import { ItemTools, LinesField, MdField, TextField } from '../components/lessonEditor/fields';
import { BLOCK_MENU, emptyLessonContent, lessonBlockIds, moveItem, newBlock, newPage, normalizeLessonContent, removeAt, replaceAt, type BlockType } from '../lib/lesson/edit';
import { allowedPrerequisites, issuesAt, LESSON_EDIT_LIMITS, validateLessonContent } from '../lib/lesson/validate';
import { orderPath } from '../lib/lesson/path';
import { pageTitle } from '../lib/lesson/pages';
import { DIFFICULTY_LABELS, LEARNING_STYLE_LABELS, type Difficulty, type LearningStyle, type Lesson, type LessonContent, type Subject, type Topic } from '../lib/model';
import { confirmDialog } from '../store/dialog';
import { toast } from '../store/toast';
import { useSettingsStore } from '../store/settings';

/** Editor lekce (zadání v3, sekce 3.7): vlastnosti, stránky, bloky a náhled stránky. */

interface EditorData {
  subject: Subject;
  topics: Topic[];
  lessons: Lesson[];
  lesson: Lesson | null;
}

export default function LessonEditorPage() {
  const { subjectId, lessonId } = useParams();
  const data = useLiveQuery(async (): Promise<EditorData | null> => {
    if (!subjectId) return null;
    const [subject, topics, lessons] = await Promise.all([
      db.subjects.get(subjectId),
      db.topics.where('subjectId').equals(subjectId).sortBy('order'),
      db.lessons.where('subjectId').equals(subjectId).toArray(),
    ]);
    if (!subject) return null;
    const lesson = lessonId ? (lessons.find((l) => l.id === lessonId) ?? null) : null;
    if (lessonId && !lesson) return null;
    return { subject, topics, lessons, lesson };
  }, [subjectId, lessonId]);

  if (data === undefined) return <PageFallback />;
  if (data === null) {
    return (
      <EmptyState title="Lekce nenalezena" heading="h1">
        <Link to="/book" className="font-semibold text-accent underline">
          Zpět do Učebnice
        </Link>
      </EmptyState>
    );
  }
  if (data.topics.length === 0) {
    return (
      <EmptyState title="Předmět nemá žádný okruh" heading="h1">
        <p>Lekce patří do okruhu. Nejdřív v předmětu přidej okruh.</p>
        <Link to={`/subjects/${data.subject.id}`} className={buttonClass('primary', 'md', 'mt-4')}>
          Otevřít předmět
        </Link>
      </EmptyState>
    );
  }
  // Editor se inicializuje jednou pro lekci; živá data jen pro seznam lekcí předmětu.
  return <Editor key={data.lesson?.id ?? 'new'} data={data} />;
}

interface Draft {
  content: LessonContent;
  topicId: string;
  prerequisites: string[];
  followUps: string[];
}

function initialDraft(data: EditorData, topicParam: string | null): Draft {
  const l = data.lesson;
  if (l) {
    const content: LessonContent = { title: l.title, goals: l.goals, difficulty: l.difficulty, pages: l.pages };
    if (l.reason !== undefined) content.reason = l.reason;
    if (l.minutes !== undefined) content.minutes = l.minutes;
    if (l.style !== undefined) content.style = l.style;
    if (l.source !== undefined) content.source = l.source;
    return { content, topicId: l.topicId, prerequisites: l.prerequisites, followUps: l.followUps };
  }
  const topicId = data.topics.some((t) => t.id === topicParam) ? (topicParam as string) : data.topics[0].id;
  return { content: emptyLessonContent(), topicId, prerequisites: [], followUps: [] };
}

function Editor({ data }: { data: EditorData }) {
  const { subject, topics, lesson } = data;
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [draft, setDraft] = useState<Draft>(() => initialDraft(data, params.get('topic')));
  const [saved, setSaved] = useState(() => JSON.stringify(draft));
  const [pageIndex, setPageIndex] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [mobileView, setMobileView] = useState<'edit' | 'preview'>('edit');
  const [addType, setAddType] = useState<BlockType>('text');
  const summaryRef = useRef<HTMLDivElement>(null);
  const fontSize = useSettingsStore((s) => s.settings.readerFontSize ?? 18);

  const dirty = JSON.stringify(draft) !== saved;
  const { content } = draft;
  const pages = content.pages;
  const current = Math.min(pageIndex, pages.length - 1);
  const page = pages[current];
  const issues = validateLessonContent(content);
  const shown = showErrors ? issues : [];
  const errorsFor = (path: string) => shown.filter((i) => i.path === path).map((i) => i.message);
  const pathUrl = `/book/${subject.id}`;

  // Opuštění s neuloženými změnami: zavření okna i odkazy v aplikaci.
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest('a[href^="#/"]') : null;
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation();
      const to = (a.getAttribute('href') ?? '#/').slice(1);
      void confirmDialog({ title: 'Odejít bez uložení?', message: 'Změny v lekci se neuloží.', confirmLabel: 'Odejít bez uložení', danger: true }).then((ok) => {
        if (ok) {
          setSaved(JSON.stringify(draft));
          navigate(to);
        }
      });
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty, draft, navigate]);

  const setContent = (patch: Partial<LessonContent>) => setDraft((d) => ({ ...d, content: { ...d.content, ...patch } }));
  const setPages = (next: LessonContent['pages']) => setContent({ pages: next });
  const setPage = (patch: Partial<LessonContent['pages'][number]>) => setPages(replaceAt(pages, current, { ...page, ...patch }));

  // Předpoklady bez kruhu (sekce 3.7).
  const selfId = lesson?.id ?? '__nova__';
  const others = orderPath(
    data.lessons.filter((l) => l.id !== selfId),
    new Map(topics.map((t) => [t.id, t.order])),
  );
  const graph = [...others.map((l) => ({ id: l.id, prerequisites: l.prerequisites })), { id: selfId, prerequisites: draft.prerequisites }];
  const allowed = allowedPrerequisites(selfId, graph);

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (issues.length > 0) {
      setShowErrors(true);
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    const id = await saveLesson(
      db,
      { id: lesson?.id, subjectId: subject.id, topicId: draft.topicId, content: normalizeLessonContent(content), prerequisites: draft.prerequisites, followUps: draft.followUps },
      currentTime(),
    );
    setSaved(JSON.stringify(draft));
    setShowErrors(false);
    toast(lesson ? 'Lekce je uložená.' : 'Lekce je vytvořená.', 'success');
    if (!lesson) navigate(`/book/${subject.id}/lessons/${id}/edit`, { replace: true });
  }

  async function remove() {
    if (!lesson) return;
    const ok = await confirmDialog({
      title: `Smazat lekci ${lesson.title}?`,
      message: 'Smaže se i postup čtení a odpovědi z bloků. Karty navázané na lekci zůstanou v okruhu jako běžné karty.',
      confirmLabel: 'Smazat lekci',
      danger: true,
    });
    if (!ok) return;
    await deleteLesson(db, lesson.id);
    setSaved(JSON.stringify(draft));
    toast(`Lekce „${lesson.title}“ byla smazána.`, 'success');
    navigate(pathUrl);
  }

  const toggle = (list: 'prerequisites' | 'followUps', id: string, on: boolean) =>
    setDraft((d) => ({ ...d, [list]: on ? [...d[list], id] : d[list].filter((x) => x !== id) }));

  const pageHasErrors = (i: number) => issuesAt(shown, `pages.${i}`).length > 0;

  const preview = (
    <div className="reader rounded-2xl border border-border bg-bg p-5" style={{ '--reader-size': `${fontSize}px` } as React.CSSProperties}>
      <h2 className="mb-4 text-[1.4em] leading-tight font-bold">
        <Markdown inline>{pageTitle(page, current)}</Markdown>
      </h2>
      <div className="reader-blocks">
        {page.blocks.map((b, i) => (
          <BlockView
            key={`${current}-${i}-${b.type}`}
            block={b}
            pages={pages}
            onGoToPage={(id) => setPageIndex(Math.max(0, pages.findIndex((p) => p.id === id)))}
            onSave={() => undefined}
          />
        ))}
      </div>
    </div>
  );

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <BackLink to={pathUrl} label={`Cesta učení: ${subject.name}`} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{lesson ? 'Upravit lekci' : 'Nová lekce'}</h1>
        <div className="flex flex-wrap gap-2">
          {lesson && (
            <Link to={lessonUrl(subject.id, lesson.id)} className={buttonClass('secondary', 'md')}>
              <BookOpen size={18} aria-hidden="true" />
              Číst
            </Link>
          )}
          <button type="submit" className={buttonClass('primary', 'md')}>
            <Save size={18} aria-hidden="true" />
            Uložit{dirty ? ' *' : ''}
          </button>
        </div>
      </div>

      {shown.length > 0 && (
        <div ref={summaryRef} tabIndex={-1} role="alert" className="mb-4 rounded-xl border border-danger p-3 text-sm text-danger outline-none">
          <p className="font-semibold">Lekci nejde uložit – oprav vyznačená pole ({shown.length}).</p>
          {shown.some((i) => i.path.startsWith('pages.')) && (
            <p className="mt-1">
              Chyby jsou na stránkách:{' '}
              {[...new Set(shown.filter((i) => i.path.startsWith('pages.')).map((i) => Number(i.path.split('.')[1])))].map((pi) => (
                <button key={pi} type="button" className="mr-2 font-semibold underline" onClick={() => setPageIndex(pi)}>
                  {pi + 1}
                </button>
              ))}
            </p>
          )}
        </div>
      )}

      <section className={`${cardClass} space-y-4 p-4 sm:p-5`} aria-labelledby="lesson-props">
        <h2 id="lesson-props" className="text-lg font-bold">
          Vlastnosti lekce
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <TextField label="Název" value={content.title} errors={errorsFor('title')} onChange={(title) => setContent({ title })} />
          <div>
            <label htmlFor="lesson-topic" className={labelClass}>
              Okruh
            </label>
            <select id="lesson-topic" className={inputClass} value={draft.topicId} onChange={(e) => setDraft((d) => ({ ...d, topicId: e.target.value }))}>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lesson-style" className={labelClass}>
              Styl
            </label>
            <select
              id="lesson-style"
              className={inputClass}
              value={content.style ?? ''}
              onChange={(e) => {
                const next = { ...content };
                if (e.target.value) next.style = e.target.value as LearningStyle;
                else delete next.style;
                setDraft((d) => ({ ...d, content: next }));
              }}
            >
              <option value="">Podle předmětu ({LEARNING_STYLE_LABELS[subject.style ?? 'mix']})</option>
              {(Object.keys(LEARNING_STYLE_LABELS) as LearningStyle[]).map((s) => (
                <option key={s} value={s}>
                  {LEARNING_STYLE_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="lesson-difficulty" className={labelClass}>
                Obtížnost
              </label>
              <select id="lesson-difficulty" className={inputClass} value={content.difficulty} onChange={(e) => setContent({ difficulty: Number(e.target.value) as Difficulty })}>
                {([1, 2, 3] as const).map((d) => (
                  <option key={d} value={d}>
                    {DIFFICULTY_LABELS[d]}
                  </option>
                ))}
              </select>
            </div>
            <TextField
              label="Minuty"
              hint="(prázdné = odhad)"
              type="number"
              min={LESSON_EDIT_LIMITS.minutes[0]}
              max={LESSON_EDIT_LIMITS.minutes[1]}
              value={content.minutes === undefined ? '' : String(content.minutes)}
              errors={errorsFor('minutes')}
              onChange={(v) => {
                const next = { ...content };
                if (v.trim()) next.minutes = Number(v);
                else delete next.minutes;
                setDraft((d) => ({ ...d, content: next }));
              }}
            />
          </div>
        </div>
        <LinesField label="Po této lekci budeš umět" what="cíl" addLabel="Přidat cíl" max={LESSON_EDIT_LIMITS.goals} items={content.goals} errors={errorsFor('goals')} onChange={(goals) => setContent({ goals })} />
        <div className="grid gap-4 md:grid-cols-2">
          <MdField label="Proč je lekce v cestě tady" hint="(nepovinné)" rows={2} value={content.reason ?? ''} onChange={(reason) => setContent({ reason })} />
          <TextField label="Zdroj" hint="(nepovinné)" value={content.source ?? ''} onChange={(source) => setContent({ source })} />
        </div>
        {others.length > 0 && (
          <div className="grid gap-4 md:grid-cols-2">
            <fieldset>
              <legend className={labelClass}>Předpoklady (doporučuju nejdřív)</legend>
              <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
                {others.map((l) => {
                  const checked = draft.prerequisites.includes(l.id);
                  const disabled = !checked && !allowed.has(l.id);
                  return (
                    <li key={l.id}>
                      <label className={`flex items-center gap-2 text-sm ${disabled ? 'text-muted' : ''}`} title={disabled ? 'Vytvořilo by kruh v předpokladech' : undefined}>
                        <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => toggle('prerequisites', l.id, e.target.checked)} />
                        {l.title}
                        {disabled && <span className="text-xs">(kruh)</span>}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
            <fieldset>
              <legend className={labelClass}>Návaznosti (kde se látka použije dál)</legend>
              <ul className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-border p-2">
                {others.map((l) => (
                  <li key={l.id}>
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={draft.followUps.includes(l.id)} onChange={(e) => toggle('followUps', l.id, e.target.checked)} />
                      {l.title}
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)] 2xl:grid-cols-[14rem_minmax(0,1fr)_minmax(0,1fr)]">
        <nav aria-label="Stránky lekce" className={`${cardClass} h-fit p-2`}>
          <p className="px-2 pb-1 text-xs font-semibold tracking-wide text-muted uppercase">Stránky</p>
          <ol className="space-y-0.5">
            {pages.map((p, i) => (
              <li key={`${i}-${p.id}`}>
                <button
                  type="button"
                  aria-current={i === current ? 'page' : undefined}
                  onClick={() => setPageIndex(i)}
                  className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm ${i === current ? 'bg-accent-soft font-semibold text-accent' : 'hover:bg-surface-2'}`}
                >
                  <span className="w-4 text-xs text-muted tabular-nums">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{pageTitle(p, i)}</span>
                  {pageHasErrors(i) && <span className="size-2 rounded-full bg-danger" role="img" aria-label="obsahuje chyby" />}
                </button>
              </li>
            ))}
          </ol>
          {issuesAt(shown, 'pages').filter((i) => i.path === 'pages').map((i) => (
            <p key={i.message} className="px-2 pt-1 text-xs text-danger">
              {i.message}
            </p>
          ))}
          {pages.length < LESSON_EDIT_LIMITS.pagesPerLesson && (
            <button
              type="button"
              className={buttonClass('ghost', 'sm', 'mt-1 w-full text-accent')}
              onClick={() => {
                setPages([...pages, newPage(pages)]);
                setPageIndex(pages.length);
              }}
            >
              <Plus size={16} aria-hidden="true" />
              Přidat stránku
            </button>
          )}
        </nav>

        <section aria-labelledby="page-editor-title" className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="page-editor-title" className="text-lg font-bold">
              Stránka {current + 1}
            </h2>
            <ItemTools
              index={current}
              count={pages.length}
              what="stránku"
              canRemove={pages.length > 1}
              onMove={(d) => {
                setPages(moveItem(pages, current, d));
                setPageIndex(current + d);
              }}
              onRemove={() =>
                void confirmDialog({ title: `Smazat stránku ${pageTitle(page, current)}?`, message: `Smaže se i ${page.blocks.length} bloků na ní.`, confirmLabel: 'Smazat stránku', danger: true }).then((ok) => {
                  if (!ok) return;
                  setPages(removeAt(pages, current));
                  setPageIndex(Math.max(0, current - 1));
                })
              }
            />
          </div>
          <div role="tablist" aria-label="Režim" className="mb-3 flex gap-1 rounded-xl bg-surface-2 p-1 2xl:hidden">
            {(['edit', 'preview'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mobileView === m}
                onClick={() => setMobileView(m)}
                className={`min-h-10 flex-1 rounded-lg text-sm font-semibold ${mobileView === m ? 'bg-surface shadow-sm' : 'text-muted'}`}
              >
                {m === 'edit' ? 'Upravit' : 'Náhled'}
              </button>
            ))}
          </div>

          <div className={mobileView === 'edit' ? 'space-y-4' : 'hidden space-y-4 2xl:block'}>
            <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
              <TextField label="Nadpis stránky" hint="(nepovinné)" value={page.title ?? ''} onChange={(title) => setPage({ title })} />
              <TextField label="Id stránky" value={page.id} errors={errorsFor(`pages.${current}.id`)} onChange={(id) => setPage({ id })} />
            </div>
            {errorsFor(`pages.${current}.blocks`).map((m) => (
              <p key={m} className="text-sm text-danger">
                {m}
              </p>
            ))}
            <ol className="space-y-3">
              {page.blocks.map((block, i) => (
                <li key={`${current}-${i}`} className={`${cardClass} p-4`}>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold tracking-wide text-accent uppercase">{BLOCK_LABELS[block.type]}</p>
                    <ItemTools
                      index={i}
                      count={page.blocks.length}
                      what={`blok ${i + 1}`}
                      canRemove={page.blocks.length > 1}
                      onMove={(d) => setPage({ blocks: moveItem(page.blocks, i, d) })}
                      onRemove={() => setPage({ blocks: removeAt(page.blocks, i) })}
                    />
                  </div>
                  <BlockEditor
                    block={block}
                    pages={pages}
                    onChange={(b) => setPage({ blocks: replaceAt(page.blocks, i, b) })}
                    errorsFor={(field) => errorsFor(`pages.${current}.blocks.${i}.${field}`)}
                  />
                </li>
              ))}
            </ol>
            {page.blocks.length < LESSON_EDIT_LIMITS.blocksPerPage && (
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="add-block" className="sr-only">
                  Typ nového bloku
                </label>
                <select id="add-block" className={`${inputClass} w-auto`} value={addType} onChange={(e) => setAddType(e.target.value as BlockType)}>
                  {BLOCK_MENU.map((t) => (
                    <option key={t} value={t}>
                      {BLOCK_LABELS[t]}
                    </option>
                  ))}
                </select>
                <button type="button" className={buttonClass('secondary', 'md')} onClick={() => setPage({ blocks: [...page.blocks, newBlock(addType, lessonBlockIds(content))] })}>
                  <Plus size={18} aria-hidden="true" />
                  Přidat blok
                </button>
              </div>
            )}
          </div>
          <div className={mobileView === 'preview' ? '2xl:hidden' : 'hidden'}>{preview}</div>
        </section>

        <aside aria-label="Náhled stránky" className="hidden min-w-0 2xl:block">
          <div className="sticky top-4 max-h-[calc(100dvh-2rem)] overflow-y-auto">
            <p className={labelClass}>Náhled</p>
            {preview}
          </div>
        </aside>
      </div>

      <div className="mt-6 flex flex-wrap justify-between gap-2 border-t border-border pt-4">
        {lesson ? (
          <button type="button" className={buttonClass('danger', 'md')} onClick={() => void remove()}>
            <Trash2 size={18} aria-hidden="true" />
            Smazat lekci
          </button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <Link to={pathUrl} className={buttonClass('secondary', 'md')}>
            Zpět
          </Link>
          <button type="submit" className={buttonClass('primary', 'md')}>
            <Save size={18} aria-hidden="true" />
            Uložit
          </button>
        </div>
      </div>
    </form>
  );
}
