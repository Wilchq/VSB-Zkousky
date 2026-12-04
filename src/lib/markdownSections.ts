/**
 * Obalí sekce vykresleného Markdownu: každý nadpis ## / ### i s textem pod ním do `<section data-sec-line>`
 * (### uvnitř předchozí ##). Pořadí a obsah uzlů se nemění – text poznámky (a ukotvení zvýraznění) zůstává stejný.
 * Pracuje se stromem hast (rehype plugin), typy jsou jen minimální strukturální.
 */
export interface SectionTreeNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: SectionTreeNode[];
  position?: { start: { line: number } };
}

function section(heading: SectionTreeNode): SectionTreeNode {
  return { type: 'element', tagName: 'section', properties: { dataSecLine: heading.position?.start.line ?? 0, className: ['md-sec'] }, children: [heading] };
}

export function wrapSections(root: { children: SectionTreeNode[] }): void {
  const out: SectionTreeNode[] = [];
  let h2: SectionTreeNode | null = null;
  let h3: SectionTreeNode | null = null;
  for (const child of root.children) {
    if (child.type === 'element' && child.tagName === 'h2') {
      h2 = section(child);
      h3 = null;
      out.push(h2);
    } else if (child.type === 'element' && child.tagName === 'h3') {
      h3 = section(child);
      (h2?.children ?? out).push(h3);
    } else {
      (h3?.children ?? h2?.children ?? out).push(child);
    }
  }
  root.children = out;
}

/** Rehype plugin s funkcí `wrapSections`. */
export function rehypeSections() {
  return (tree: { children: SectionTreeNode[] }) => wrapSections(tree);
}
