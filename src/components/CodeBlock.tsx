import { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { codeLanguageLabel, normalizeCodeLanguage } from '../lib/codeLanguage';
import { toast } from '../store/toast';

/**
 * Blok kódu v Markdownu: popisek jazyka, tlačítko Kopírovat a líně načtené zvýraznění syntaxe.
 * Kód se nikdy nespouští. Ovládací prvky mají data-hl-ignore (nepatří do textu pro zvýrazňování).
 */
export function CodeBlock({ code, language }: { code: string; language: string | null }) {
  const lang = normalizeCodeLanguage(language);
  const [highlighted, setHighlighted] = useState<{ code: string; html: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!lang) return;
    let alive = true;
    void import('./codeHighlight')
      .then((m) => m.highlightCode(code, lang))
      .then((html) => {
        if (alive && html !== null) setHighlighted({ code, html });
      });
    return () => {
      alive = false;
    };
  }, [code, lang]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast('Kód se nepodařilo zkopírovat – označ ho a zkopíruj ručně.', 'error');
    }
  };

  const html = highlighted && highlighted.code === code ? highlighted.html : null;
  const codeClass = `hljs${lang ? ` language-${lang}` : ''}`;
  return (
    <div className="md-code">
      <div className="md-code-bar print:hidden" data-hl-ignore="">
        <span className="text-xs text-muted">{language ? codeLanguageLabel(language) : 'Kód'}</span>
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs text-muted hover:bg-surface hover:text-text"
          onClick={() => void copy()}
          aria-label={copied ? 'Kód zkopírován' : 'Kopírovat kód'}
          title="Kopírovat kód do schránky"
        >
          {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
          {copied ? 'Zkopírováno' : 'Kopírovat'}
        </button>
      </div>
      <pre>
        {html !== null ? <code className={codeClass} dangerouslySetInnerHTML={{ __html: html }} /> : <code className={codeClass}>{code}</code>}
      </pre>
    </div>
  );
}
