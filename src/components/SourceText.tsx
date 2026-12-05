import { ExternalLink } from 'lucide-react';
import { parseSourceLink } from '../lib/course/url';

/**
 * Zdroj (lekce, poznámky, karty, obrázku): adresa http(s) nebo „název – adresa“ jako odkaz
 * do nové karty, jinak obyčejný text.
 */
export function SourceText({ source, className = '' }: { source: string; className?: string }) {
  const link = parseSourceLink(source);
  if (!link) return <span className={className}>{source}</span>;
  return (
    <a
      href={link.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1 break-all underline underline-offset-2 hover:text-accent ${className}`}
      title={link.url}
    >
      {link.label}
      <ExternalLink size={13} aria-hidden="true" className="shrink-0" />
      <span className="sr-only">(otevře se v nové kartě)</span>
    </a>
  );
}
