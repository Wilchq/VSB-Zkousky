import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, ChevronLeft, ChevronRight, List, Type } from 'lucide-react';
import { db } from '../db/db';
import { useLessonView, type LessonView } from '../db/hooks';
import { openLesson, recordReading, saveLessonPosition } from '../db/repo/lessons';
import { PageFallback } from '../components/Layout';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { Markdown } from '../components/Markdown';
import { BlockView } from '../components/reader/BlockView';
import { ReaderToc } from '../components/reader/ReaderToc';
import { TypographySettings } from '../components/reader/TypographySettings';
import { LessonIntro } from '../components/reader/LessonIntro';
import { LessonEnd } from '../components/reader/LessonEnd';
import { StyleBadge } from '../components/book/bits';
import { buttonClass } from '../components/styles';
import { currentTime } from '../components/clock';
import { useSettingsStore } from '../store/settings';
import { effectiveStyle } from '../lib/lesson/path';
import { blockKey, clampPage, pageIdForProgress, pageTitle, parsePageParam, readerPageAt, readerPageCount, resumePage } from '../lib/lesson/pages';
import { toStudyDay } from '../lib/studyDay';
import { subjectColorStyle } from '../lib/palette';

/** Čtečka lekce jako stránka z knihy (zadání v3, sekce 3.5). */
export default function LessonReaderPage() {
  const { lessonId } = useParams();
  const view = useLessonView(lessonId);
  if (view === undefined) return <PageFallback />;
  if (view === null) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState title="Lekce neexistuje" heading="h1">
          <p>Možná byla smazána.</p>
          <Link to="/book" className={buttonClass('primary', 'md', 'mt-4')}>
            Zpět do Učebnice
          </Link>
        </EmptyState>
      </div>
    );
  }
  return <Reader key={view.lesson.id} view={view} />;
}

const isTypingTarget = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.closest('dialog[open]') !== null);

function Reader({ view }: { view: LessonView }) {
  const { lesson, subject } = view;
  const [params, setParams] = useSearchParams();
  const fontSize = useSettingsStore((s) => s.settings.readerFontSize ?? 18);
  const font = useSettingsStore((s) => s.settings.readerFont ?? 'sans');
  const dayStartHour = useSettingsStore((s) => s.settings.dayStartHour);
  const [tocOpen, setTocOpen] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);
  const [flash, setFlash] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const pages = lesson.pages;
  const total = readerPageCount(pages.length);
  const requested = parsePageParam(params.get('page'));
  const pageNumber = clampPage(requested ?? resumePage(pages, view.progress?.lastPageId, view.progress?.lastPageIndex), pages.length);
  const page = readerPageAt(pageNumber, pages.length);
  const style = effectiveStyle(lesson, subject);
  const cardCount = useLiveQuery(() => db.cards.where('lessonId').equals(lesson.id).count(), [lesson.id]) ?? 0;
  const pathUrl = `/book/${subject.id}`;

  // Otevření lekce = rozečtená; adresa vždy s číslem stránky (aby šlo odkazovat).
  useEffect(() => {
    void openLesson(db, lesson, currentTime());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- jen při otevření lekce
  }, []);
  useEffect(() => {
    if (requested !== pageNumber) setParams({ page: String(pageNumber) }, { replace: true });
  }, [requested, pageNumber, setParams]);

  // Uložení místa, posun nahoru a fokus na nadpis stránky po přechodu.
  useEffect(() => {
    void saveLessonPosition(db, lesson, pageIdForProgress(page, pages), page.kind === 'content' ? page.index : undefined, currentTime());
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- jen při změně stránky
  }, [pageNumber]);

  // Čas čtení: počítá se jen při viditelném okně, ukládá se průběžně.
  useEffect(() => {
    let since = document.visibilityState === 'visible' ? currentTime() : null;
    const flush = () => {
      if (since === null) return;
      const now = currentTime();
      void recordReading(db, lesson, now - since, toStudyDay(now, dayStartHour), now);
      since = now;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') since = currentTime();
      else {
        flush();
        since = null;
      }
    };
    const timer = window.setInterval(flush, 30_000);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      flush();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [lesson, dayStartHour]);

  const go = useCallback(
    (n: number) => {
      const next = clampPage(n, pages.length);
      if (next !== pageNumber) setParams({ page: String(next) });
    },
    [pageNumber, pages.length, setParams],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || isTypingTarget(e.target)) return;
      const map: Record<string, number> = { ArrowLeft: pageNumber - 1, ArrowRight: pageNumber + 1, Home: 1, End: total };
      if (e.key in map) {
        e.preventDefault();
        go(map[e.key]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, pageNumber, total]);

  const goToPageId = (pageId: string) => {
    const index = pages.findIndex((p) => p.id === pageId);
    if (index >= 0) {
      go(index + 2);
      setFlash((f) => f + 1);
    }
  };

  const heading = page.kind === 'intro' ? lesson.title : page.kind === 'end' ? 'Konec lekce' : pageTitle(pages[page.index], page.index);

  return (
    <div className={`subject-color reader ${font === 'serif' ? 'reader-serif' : ''}`} style={{ ...subjectColorStyle(subject.color), '--reader-size': `${fontSize}px` } as React.CSSProperties}>
      <header className="sticky top-0 z-20 border-b border-border bg-bg/95 pt-[env(safe-area-inset-top)] font-sans text-base backdrop-blur">
        <div className="flex items-center gap-2 px-3 py-2 sm:px-4">
          <Link to={pathUrl} className={buttonClass('ghost', 'sm', 'shrink-0')} title="Zpět na cestu učení" aria-label="Zpět na cestu učení">
            <ArrowLeft size={18} aria-hidden="true" />
            <span className="hidden md:inline">Cesta učení</span>
          </Link>
          <p className="flex min-w-0 flex-1 items-center gap-2">
            <span className="truncate font-semibold">{lesson.title}</span>
            <StyleBadge style={style} className="hidden shrink-0 sm:inline-flex" />
          </p>
          <p className="shrink-0 text-sm tabular-nums text-muted" aria-live="polite">
            stránka {pageNumber} / {total}
          </p>
          <button type="button" className={buttonClass('ghost', 'sm', 'shrink-0 xl:hidden')} onClick={() => setTocOpen(true)} title="Obsah lekce" aria-label="Obsah lekce">
            <List size={18} aria-hidden="true" />
            <span className="hidden sm:inline">Obsah</span>
          </button>
          <button type="button" className={buttonClass('ghost', 'sm', 'shrink-0')} onClick={() => setTypeOpen(true)} title="Nastavení písma" aria-label="Nastavení písma">
            <Type size={18} aria-hidden="true" />
            <span aria-hidden="true">Aa</span>
          </button>
        </div>
        <div
          className="h-1 bg-surface-2"
          role="progressbar"
          aria-label="Postup lekcí"
          aria-valuemin={1}
          aria-valuemax={total}
          aria-valuenow={pageNumber}
          aria-valuetext={`stránka ${pageNumber} z ${total}`}
        >
          <div className="h-full bg-subject transition-[width] duration-300" style={{ width: `${(pageNumber / total) * 100}%` }} />
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[90rem] grid-cols-1 gap-8 px-4 pb-[max(2rem,env(safe-area-inset-bottom))] xl:grid-cols-[17rem_minmax(0,1fr)_17rem]">
        <nav aria-label="Obsah lekce" className="hidden font-sans text-base xl:block">
          <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto pt-8">
            <p className="mb-2 px-3 text-xs font-semibold tracking-wide text-muted uppercase">Obsah lekce</p>
            <ReaderToc pages={pages} current={pageNumber} onGo={go} />
          </div>
        </nav>

        <article className="reader-measure mx-auto w-full pt-8 sm:pt-12">
          <h1 ref={headingRef} tabIndex={-1} className="mb-6 text-[1.6em] leading-tight font-bold tracking-tight outline-none">
            {page.kind === 'content' && <span className="mb-1 block font-sans text-sm font-semibold text-muted">{lesson.title}</span>}
            <Markdown inline>{heading}</Markdown>
          </h1>

          {page.kind === 'intro' && <LessonIntro view={view} style={style} onStart={() => go(2)} />}
          {page.kind === 'content' && (
            <div key={`${page.index}-${flash}`} className={`reader-blocks ${flash ? 'reader-flash' : ''}`}>
              {pages[page.index].blocks.map((block, i) => (
                <BlockView key={blockKey(pages[page.index], i, block)} block={block} pages={pages} onGoToPage={goToPageId} />
              ))}
            </div>
          )}
          {page.kind === 'end' && <LessonEnd view={view} style={style} cardCount={cardCount} />}

          <nav aria-label="Listování" className="mt-12 flex items-center justify-between gap-3 border-t border-border pt-6 font-sans text-base">
            <button type="button" className={buttonClass('secondary', 'md')} disabled={pageNumber <= 1} onClick={() => go(pageNumber - 1)}>
              <ChevronLeft size={18} aria-hidden="true" />
              Předchozí
            </button>
            <span className="hidden text-sm text-muted sm:inline">Listuj šipkami ← →</span>
            {pageNumber < total ? (
              <button type="button" className={buttonClass('primary', 'md')} onClick={() => go(pageNumber + 1)}>
                Další
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            ) : (
              <Link to={pathUrl} className={buttonClass('secondary', 'md')}>
                Cesta učení
              </Link>
            )}
          </nav>
        </article>
        <div className="hidden xl:block" aria-hidden="true" />
      </div>

      <Modal open={tocOpen} title="Obsah lekce" onClose={() => setTocOpen(false)}>
        <div className="font-sans">
          <ReaderToc
            pages={pages}
            current={pageNumber}
            onGo={(n) => {
              setTocOpen(false);
              go(n);
            }}
          />
        </div>
      </Modal>
      <Modal open={typeOpen} title="Sazba textu" onClose={() => setTypeOpen(false)}>
        <TypographySettings />
      </Modal>
    </div>
  );
}
