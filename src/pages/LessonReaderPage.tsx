import { useCallback, useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useLessonView, type LessonView } from '../db/hooks';
import { PageFallback } from '../components/Layout';
import { EmptyState } from '../components/EmptyState';
import { LessonReader } from '../components/reader/LessonReader';
import { buttonClass } from '../components/styles';
import { clampPage, parsePageParam, resumePage } from '../lib/lesson/pages';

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
  return <ReaderRoute key={view.lesson.id} view={view} />;
}

/** Číslo stránky je v URL (?page=N); bez něj pokračuje tam, kde uživatel skončil. */
function ReaderRoute({ view }: { view: LessonView }) {
  const [params, setParams] = useSearchParams();
  const pages = view.lesson.pages;
  const requested = parsePageParam(params.get('page'));
  const pageNumber = clampPage(requested ?? resumePage(pages, view.progress?.lastPageId, view.progress?.lastPageIndex), pages.length);

  useEffect(() => {
    if (requested !== pageNumber) setParams({ page: String(pageNumber) }, { replace: true });
  }, [requested, pageNumber, setParams]);

  const go = useCallback(
    (n: number) => {
      if (n !== pageNumber) setParams({ page: String(n) });
    },
    [pageNumber, setParams],
  );

  return <LessonReader view={view} pageNumber={pageNumber} onGo={go} mode="page" />;
}
