import { Link } from 'react-router-dom';
import { BookOpen } from 'lucide-react';
import type { SubjectBook } from '../../lib/lesson/book';
import { buttonClass, type ButtonSize } from '../styles';
import { lessonUrl } from './links';

/** „Pokračovat: …“ / „Začít: …“ podle doporučení cesty učení. */
export function ContinueButton({
  book,
  size = 'md',
  className = '',
  label = 'full',
}: {
  book: SubjectBook;
  size?: ButtonSize;
  className?: string;
  /** `short` = jen „Pokračovat“ / „Začít“ (název lekce je vedle). */
  label?: 'full' | 'short';
}) {
  if (!book.next) return null;
  const { lesson, action } = book.next;
  const verb = action === 'continue' ? 'Pokračovat' : 'Začít';
  return (
    <Link to={lessonUrl(book.subject.id, lesson.lesson.id)} className={buttonClass('primary', size, `max-w-full ${className}`)} title={`${verb}: ${lesson.lesson.title}`} aria-label={`${verb}: ${lesson.lesson.title}`}>
      <BookOpen size={size === 'lg' ? 22 : 18} aria-hidden="true" className="shrink-0" />
      <span className="truncate">
        {label === 'short' ? verb : `${verb}: ${lesson.lesson.title}`}
      </span>
    </Link>
  );
}
