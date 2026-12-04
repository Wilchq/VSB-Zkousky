import { getLayer, setActiveRange } from './registry';

/**
 * Posune stránku na zvýraznění, jakmile je jeho poznámka vykreslená a ukotvená (líné vykreslení skript),
 * a na chvíli ho podtrhne. Když se do ~5 s neobjeví, zavolá `fallback`. Vrací zrušení.
 */
export function scrollToHighlight(noteId: string, highlightId: string, fallback?: () => void): () => void {
  let frame = 0;
  let tries = 0;
  let clear = 0;
  const attempt = () => {
    const range = getLayer(noteId)?.ranges.find((r) => r.highlight.id === highlightId)?.range;
    const rect = range?.getBoundingClientRect();
    if (range && rect && rect.height > 0) {
      window.scrollBy({ top: rect.top - window.innerHeight / 3 });
      setActiveRange(range);
      clear = window.setTimeout(() => setActiveRange(null), 2500);
    } else if (++tries < 300) frame = requestAnimationFrame(attempt);
    else fallback?.();
  };
  frame = requestAnimationFrame(attempt);
  return () => {
    cancelAnimationFrame(frame);
    window.clearTimeout(clear);
  };
}
