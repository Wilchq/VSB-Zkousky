/**
 * Jazyk bloku kódu v Markdownu (```python … ```) pro zvýraznění syntaxe. Čisté funkce –
 * načtení gramatik je v components/codeHighlight.ts (každý jazyk zvlášť, líně).
 */

export const CODE_LANGUAGES = [
  'python',
  'javascript',
  'typescript',
  'java',
  'c',
  'cpp',
  'csharp',
  'sql',
  'bash',
  'json',
  'xml',
  'css',
  'r',
  'go',
  'rust',
  'kotlin',
  'php',
  'matlab',
  'yaml',
  'markdown',
] as const;

export type CodeLanguage = (typeof CODE_LANGUAGES)[number];

const ALIASES: Record<string, CodeLanguage> = {
  py: 'python',
  python3: 'python',
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  node: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  'c++': 'cpp',
  cc: 'cpp',
  hpp: 'cpp',
  h: 'c',
  cs: 'csharp',
  'c#': 'csharp',
  sh: 'bash',
  shell: 'bash',
  zsh: 'bash',
  console: 'bash',
  terminal: 'bash',
  html: 'xml',
  svg: 'xml',
  xhtml: 'xml',
  postgresql: 'sql',
  postgres: 'sql',
  mysql: 'sql',
  sqlite: 'sql',
  golang: 'go',
  rs: 'rust',
  kt: 'kotlin',
  octave: 'matlab',
  yml: 'yaml',
  md: 'markdown',
  jsonc: 'json',
};

const KNOWN: ReadonlySet<string> = new Set(CODE_LANGUAGES);

/** Normalizovaný jazyk z názvu za ``` (velikost písmen nehraje roli); neznámý = null (bez zvýraznění). */
export function normalizeCodeLanguage(name: string | undefined | null): CodeLanguage | null {
  const key = name?.trim().toLowerCase();
  if (!key) return null;
  if (KNOWN.has(key)) return key as CodeLanguage;
  return Object.hasOwn(ALIASES, key) ? ALIASES[key] : null;
}

/** Název jazyka z třídy `language-xxx` (výstup Markdownu). */
export function languageFromClassName(className: string | readonly string[] | undefined): string | null {
  const classes = typeof className === 'string' ? className.split(/\s+/) : (className ?? []);
  for (const c of classes) if (c.startsWith('language-')) return c.slice('language-'.length) || null;
  return null;
}

const LABELS: Partial<Record<CodeLanguage, string>> = {
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  cpp: 'C++',
  csharp: 'C#',
  sql: 'SQL',
  json: 'JSON',
  xml: 'HTML / XML',
  css: 'CSS',
  php: 'PHP',
  yaml: 'YAML',
  matlab: 'MATLAB',
  c: 'C',
  r: 'R',
  go: 'Go',
};

/** Popisek jazyka nad blokem kódu (neznámý jazyk = jak ho autor napsal). */
export function codeLanguageLabel(name: string): string {
  const lang = normalizeCodeLanguage(name);
  if (!lang) return name;
  return LABELS[lang] ?? lang.charAt(0).toUpperCase() + lang.slice(1);
}
