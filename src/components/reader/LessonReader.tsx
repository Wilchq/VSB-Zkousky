import { useCallback, useEffect, useRef, useState } from 'react';
import { CoverLayer } from '../cover/CoverLayer';
import { CoverToggle } from '../cover/CoverToggle';
import { useCoverShortcut } from '../cover/useCoverShortcut';
import { Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { ArrowLeft, ChevronLeft, ChevronRight, ExternalLink, List, Lock, Type, X } from 'lucide-react';
import { db } from '../../db/db';
import { useBlockResponses, type LessonView } from '../../db/hooks';
import { openLesson, recordReading, saveBlockResponse, saveLessonPosition } from '../../db/repo/lessons';
import type { BlockResponse, ResponseBlockKind } from '../../lib/model';
import { effectiveStyle } from '../../lib/lesson/path';
import { blockKey, pageIdForProgress, pageTitle, readerPageAt, readerPageCount } from '../../lib/lesson/pages';
import { hasUnansweredRequired, isResponseBlock, type ResponsePatch } from '../../lib/lesson/blocks';
import { toStudyDay } from '../../lib/studyDay';
import { subjectColorStyle } from '../../lib/palette';
import { useSettingsStore } from '../../store/settings';
import { Modal } from '../Modal';
import { Markdown } from '../Markdown';
import { StyleBadge } from '../book/bits';
import { lessonUrl } from '../book/links';
import { buttonClass } from '../styles';
import { currentTime } from '../clock';
import { BlockView } from './BlockView';
import { ReaderToc } from './ReaderToc';
import { TypographySettings } from './TypographySettings';
import { LessonIntro } from './LessonIntro';
import { LessonEnd } from './LessonEnd';

export interface LessonReaderProps {
  view: LessonView;
  /** Číslo stránky čtečky od 1 (už oříznuté). */
  pageNumber: number;
  onGo: (pageNumber: number) => void;
  /** `page` = samostatná stránka, `dialog` = „Vysvětlit znovu“ přes celé okno. */
  mode: 'page' | 'dialog';
  onClose?: () => void;
}

const EMPTY_RESPONSES: ReadonlyMap<string, BlockResponse> = new Map();

const isTyping = (t: HTMLElement) => t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName);

/** Čtečka lekce (zadání v3, sekce 3.5 a 5): stránky, obsah, sazba, interaktivní bloky. */
export function LessonReader({ view, pageNumber, onGo, mode, onClose }: LessonReaderProps) {
  useCoverShortcut();
  const { lesson, subject } = view;
  const fontSize = useSettingsStore((s) => s.settings.readerFontSize ?? 18);
  const font = useSettingsStore((s) => s.settings.readerFont ?? 'sans');
  const dayStartHour = useSettingsStore((s) => s.settings.dayStartHour);
  const responses = useBlockResponses(lesson.id) ?? EMPTY_RESPONSES;
  const [tocOpen, setTocOpen] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);
  const [flash, setFlash] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const pages = lesson.pages;
  const total = readerPageCount(pages.length);
  const page = readerPageAt(pageNumber, pages.length);
  const style = effectiveStyle(lesson, subject);
  const cardCount = useLiveQuery(() => db.cards.where('lessonId').equals(lesson.id).count(), [lesson.id]) ?? 0;
  const pathUrl = `/book/${subject.id}`;
  const blocked = page.kind === 'content' && hasUnansweredRequired(pages[page.index], responses);

  // Otevření lekce = rozečtená.
  useEffect(() => {
    void openLesson(db, lesson, currentTime());
    // eslint-disable-next-line react-hooks/exhaustive-deps -- jen při otevření lekce
  }, []);

  // Uložení místa (jen ve čtečce na stránce), posun nahoru a fokus na nadpis po přechodu.
  useEffect(() => {
    if (mode === 'page') void saveLessonPosition(db, lesson, pageIdForProgress(page, pages), page.kind === 'content' ? page.index : undefined, currentTime());
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (mode === 'page') window.scrollTo({ top: 0 });
    else rootRef.current?.scrollIntoView({ block: 'start' });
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

  const go = useCallback((n: number) => onGo(Math.min(Math.max(1, n), total)), [onGo, total]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || !(e.target instanceof HTMLElement) || isTyping(e.target)) return;
      // Jiný otevřený dialog (obsah, sazba, potvrzení) má přednost.
      if ([...document.querySelectorAll('dialog[open]')].some((d) => !d.contains(rootRef.current))) return;
      const map: Record<string, number> = { ArrowLeft: pageNumber - 1, ArrowRight: pageNumber + 1, Home: 1, End: total };
      if (!(e.key in map)) return;
      e.preventDefault();
      if (e.key === 'ArrowRight' && blocked) return;
      go(map[e.key]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, pageNumber, total, blocked]);

  const goToPageId = (pageId: string) => {
    const index = pages.findIndex((p) => p.id === pageId);
    if (index >= 0) {
      go(index + 2);
      setFlash((f) => f + 1);
    }
  };

  const saver = (key: string, kind: ResponseBlockKind) => (patch: ResponsePatch, newAttempt: boolean) => {
    const now = currentTime();
    void saveBlockResponse(db, { lessonId: lesson.id, blockKey: key, kind }, patch, newAttempt, now, toStudyDay(now, dayStartHour));
  };

  const heading = page.kind === 'intro' ? lesson.title : page.kind === 'end' ? 'Konec lekce' : pageTitle(pages[page.index], page.index);
  const toc = (onPick: (n: number) => void) => <ReaderToc pages={pages} current={pageNumber} onGo={onPick} responses={responses} />;

  return (
    <div
      ref={rootRef}
      className={`subject-color reader ${font === 'serif' ? 'reader-serif' : ''}`}
      style={{ ...subjectColorStyle(subject.color), '--reader-size': `${fontSize}px` } as React.CSSProperties}
    >
      <header className="sticky top-0 z-20 border-b border-border bg-bg/95 pt-[env(safe-area-inset-top)] font-sans text-base backdrop-blur">
        <div className="flex items-center gap-2 px-3 py-2 sm:px-4">
          {mode === 'page' ? (
            <Link to={pathUrl} className={buttonClass('ghost', 'sm', 'shrink-0')} title="Zpět na cestu učení" aria-label="Zpět na cestu učení">
              <ArrowLeft size={18} aria-hidden="true" />
              <span className="hidden md:inline">Cesta učení</span>
            </Link>
          ) : (
            <button type="button" className={buttonClass('ghost', 'sm', 'shrink-0')} onClick={onClose} title="Zavřít a pokračovat v učení (Esc)" aria-label="Zavřít a pokračovat v učení">
              <X size={18} aria-hidden="true" />
              <span className="hidden md:inline">Zpět k učení</span>
            </button>
          )}
          <p className="flex min-w-0 flex-1 items-center gap-2">
            <span className="truncate font-semibold">{lesson.title}</span>
            <StyleBadge style={style} className="hidden shrink-0 sm:inline-flex" />
          </p>
          {mode === 'dialog' && (
            <Link to={lessonUrl(subject.id, lesson.id, pageNumber)} className={buttonClass('ghost', 'sm', 'shrink-0')} title="Otevřít celou lekci" aria-label="Otevřít celou lekci">
              <ExternalLink size={18} aria-hidden="true" />
              <span className="hidden lg:inline">Otevřít celou lekci</span>
            </Link>
          )}
          <p className="shrink-0 text-sm tabular-nums text-muted" aria-live="polite">
            stránka {pageNumber} / {total}
          </p>
          <button type="button" className={buttonClass('ghost', 'sm', 'shrink-0 xl:hidden')} onClick={() => setTocOpen(true)} title="Obsah lekce" aria-label="Obsah lekce">
            <List size={18} aria-hidden="true" />
            <span className="hidden sm:inline">Obsah</span>
          </button>
          {page.kind === 'content' && <CoverToggle size="sm" className="shrink-0" />}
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
            {toc(go)}
          </div>
        </nav>

        <article className="reader-measure mx-auto w-full pt-8 sm:pt-12">
          <h1 ref={headingRef} tabIndex={-1} className="mb-6 text-[1.6em] leading-tight font-bold tracking-tight outline-none">
            {page.kind === 'content' && <span className="mb-1 block font-sans text-sm font-semibold text-muted">{lesson.title}</span>}
            <Markdown inline>{heading}</Markdown>
          </h1>

          {page.kind === 'intro' && <LessonIntro view={view} style={style} onStart={() => go(2)} />}
          {page.kind === 'content' && (
            <CoverLayer key={`${page.index}-${flash}`} content={JSON.stringify(pages[page.index].blocks)} className={`reader-blocks ${flash ? 'reader-flash' : ''}`}>
              {pages[page.index].blocks.map((block, i) => {
                const key = blockKey(pages[page.index], i, block);
                return (
                  <BlockView
                    key={key}
                    block={block}
                    pages={pages}
                    onGoToPage={goToPageId}
                    response={responses.get(key)}
                    onSave={saver(key, isResponseBlock(block) ? block.type : 'why')}
                  />
                );
              })}
            </CoverLayer>
          )}
          {page.kind === 'end' && <LessonEnd view={view} style={style} cardCount={cardCount} responses={responses} onGo={go} mode={mode} />}

          <nav aria-label="Listování" className="mt-12 border-t border-border pt-6 font-sans text-base">
            <div className="flex items-center justify-between gap-3">
              <button type="button" className={buttonClass('secondary', 'md')} disabled={pageNumber <= 1} onClick={() => go(pageNumber - 1)}>
                <ChevronLeft size={18} aria-hidden="true" />
                Předchozí
              </button>
              <span className="hidden text-sm text-muted sm:inline">Listuj šipkami ← →</span>
              {pageNumber < total ? (
                <button
                  type="button"
                  className={buttonClass('primary', 'md')}
                  disabled={blocked}
                  aria-describedby={blocked ? 'reader-blocked' : undefined}
                  onClick={() => go(pageNumber + 1)}
                >
                  {blocked && <Lock size={16} aria-hidden="true" />}
                  Další
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              ) : mode === 'page' ? (
                <Link to={pathUrl} className={buttonClass('secondary', 'md')}>
                  Cesta učení
                </Link>
              ) : (
                <button type="button" className={buttonClass('primary', 'md')} onClick={onClose}>
                  Zpět k učení
                </button>
              )}
            </div>
            {blocked && (
              <p id="reader-blocked" className="mt-3 text-right text-sm text-muted">
                Nejdřív odpověz na otázku výše – stačí jakákoli odpověď.
              </p>
            )}
          </nav>
        </article>
        <div className="hidden xl:block" aria-hidden="true" />
      </div>

      <Modal open={tocOpen} title="Obsah lekce" onClose={() => setTocOpen(false)}>
        <div className="font-sans">
          {toc((n) => {
            setTocOpen(false);
            go(n);
          })}
        </div>
      </Modal>
      <Modal open={typeOpen} title="Sazba textu" onClose={() => setTypeOpen(false)}>
        <TypographySettings />
      </Modal>
    </div>
  );
}
