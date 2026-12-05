import hljs from 'highlight.js/lib/core';
import type { LanguageFn } from 'highlight.js';
import type { CodeLanguage } from '../lib/codeLanguage';

/**
 * Zvýraznění syntaxe (highlight.js core). Načítá se líně z CodeBlock a každá gramatika je
 * samostatný malý chunk – stáhne se jen jazyk, který se na stránce opravdu použil.
 */
const LOADERS: Record<CodeLanguage, () => Promise<{ default: LanguageFn }>> = {
  python: () => import('highlight.js/lib/languages/python'),
  javascript: () => import('highlight.js/lib/languages/javascript'),
  typescript: () => import('highlight.js/lib/languages/typescript'),
  java: () => import('highlight.js/lib/languages/java'),
  c: () => import('highlight.js/lib/languages/c'),
  cpp: () => import('highlight.js/lib/languages/cpp'),
  csharp: () => import('highlight.js/lib/languages/csharp'),
  sql: () => import('highlight.js/lib/languages/sql'),
  bash: () => import('highlight.js/lib/languages/bash'),
  json: () => import('highlight.js/lib/languages/json'),
  xml: () => import('highlight.js/lib/languages/xml'),
  css: () => import('highlight.js/lib/languages/css'),
  r: () => import('highlight.js/lib/languages/r'),
  go: () => import('highlight.js/lib/languages/go'),
  rust: () => import('highlight.js/lib/languages/rust'),
  kotlin: () => import('highlight.js/lib/languages/kotlin'),
  php: () => import('highlight.js/lib/languages/php'),
  matlab: () => import('highlight.js/lib/languages/matlab'),
  yaml: () => import('highlight.js/lib/languages/yaml'),
  markdown: () => import('highlight.js/lib/languages/markdown'),
};

const pending = new Map<CodeLanguage, Promise<void>>();

function ensureLanguage(language: CodeLanguage): Promise<void> {
  let p = pending.get(language);
  if (!p) {
    p = LOADERS[language]().then((m) => hljs.registerLanguage(language, m.default));
    pending.set(language, p);
  }
  return p;
}

/** HTML se zvýrazněným kódem (text je escapovaný knihovnou), při chybě null = zůstane prostý text. */
export async function highlightCode(code: string, language: CodeLanguage): Promise<string | null> {
  try {
    await ensureLanguage(language);
    return hljs.highlight(code, { language, ignoreIllegals: true }).value;
  } catch {
    return null;
  }
}
