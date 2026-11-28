/**
 * Předzpracování Markdownu před vykreslením:
 * řádek obsahující jen `$$…$$` převede na blokový vzorec (remark-math vyžaduje $$ na samostatných řádcích).
 */
export function normalizeMath(markdown: string): string {
  return markdown.replace(/^([ \t]*)\$\$([^\n]+?)\$\$[ \t]*$/gm, (_m, indent: string, body: string) => `${indent}$$\n${indent}${body.trim()}\n${indent}$$`);
}
