import { useMemo } from 'react';
import ReactMarkdown, { defaultUrlTransform, type Components, type Options } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { normalizeMath } from '../lib/markdown';
import { headingId } from '../lib/toc';
import { rehypeSections } from '../lib/markdownSections';
import { markdownImages, parseImageUrl } from '../lib/images';
import { openImageViewer, type ViewerItem } from '../store/viewer';
import { StoredImage } from './images/StoredImage';
import { CodeBlock } from './CodeBlock';
import { safeLinkUrl } from '../lib/course/url';
import { languageFromClassName } from '../lib/codeLanguage';
import { CALLOUT_LABELS, isCalloutType, rehypeCallouts, type CalloutType } from '../lib/markdownCallouts';
import { rehypeCloze } from '../lib/markdownCloze';
import { AlertTriangle, Boxes, BookMarked, FlaskConical, Lightbulb, Shuffle, type LucideIcon } from 'lucide-react';

const CALLOUT_ICONS: Record<CalloutType, LucideIcon> = {
  kostka: Boxes,
  definice: BookMarked,
  priklad: FlaskConical,
  nesplest: Shuffle,
  pomucka: Lightbulb,
  pozor: AlertTriangle,
};

/**
 * Odkazy jen http(s) (jinak se vykreslí jako text); obrázky: interní `obrazek:<id>`,
 * ostatní adresy ošetří výchozí funkce react-markdown.
 */
function urlTransform(url: string, key: string): string {
  if (key === 'href') return safeLinkUrl(url);
  return parseImageUrl(url) ? url : defaultUrlTransform(url);
}

interface HastNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
}

function hastText(node: HastNode): string {
  if (node.type === 'text') return node.value ?? '';
  return (node.children ?? []).map(hastText).join('');
}

/** Obrázky z jednoho Markdownu pro procházení šipkami v prohlížeči. */
function viewerItems(markdown: string): ViewerItem[] {
  return markdownImages(markdown)
    .map((img) => ({ id: parseImageUrl(img.target), alt: img.alt }))
    .filter((x): x is { id: string; alt: string } => !!x.id)
    .map((x) => ({ imageId: x.id, caption: x.alt || undefined }));
}

function imageComponents(markdown: string, inline: boolean): Components {
  return {
    img: ({ src, alt }) => {
      const id = typeof src === 'string' ? parseImageUrl(src) : null;
      const text = alt ?? '';
      if (!id) {
        // Obrázek z internetu (funguje jen online).
        return <img src={typeof src === 'string' ? src : undefined} alt={text} loading="lazy" decoding="async" className="max-w-full rounded-lg" />;
      }
      const open = (el: HTMLElement) => {
        const items = viewerItems(markdown);
        openImageViewer(items, Math.max(0, items.findIndex((i) => i.imageId === id)), el);
      };
      if (inline) {
        return <StoredImage imageId={id} alt={text} maxHeight="45vh" className="mx-auto my-2" onOpen={open} />;
      }
      return (
        <span className="md-figure my-4 block">
          <StoredImage imageId={id} alt={text} maxHeight="70vh" className="mx-auto" onOpen={open} />
          {text && <span className="mt-1.5 block text-center text-sm text-muted">{text}</span>}
        </span>
      );
    },
  };
}

const INLINE_COMPONENTS: Components = {
  p: ({ children }) => <>{children}</>,
};

const BLOCK_COMPONENTS: Components = {
  a: ({ children, href }) =>
    href ? (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
  pre: ({ node, children }) => {
    const code = (node as HastNode | undefined)?.children?.find((c) => c.type === 'element' && c.tagName === 'code');
    if (!code) return <pre>{children}</pre>;
    const className = code.properties?.className;
    const language = languageFromClassName(Array.isArray(className) ? className.map(String) : typeof className === 'string' ? className : undefined);
    return <CodeBlock code={hastText(code).replace(/\n$/, '')} language={language} />;
  },
  aside: ({ node, children }) => {
    const type = String(node?.properties?.dataCallout ?? '');
    if (!isCalloutType(type)) return <aside>{children}</aside>;
    const Icon = CALLOUT_ICONS[type];
    const title = typeof node?.properties?.dataTitle === 'string' ? node.properties.dataTitle : CALLOUT_LABELS[type];
    return (
      <aside className="md-callout" data-callout={type}>
        {/* Nadpis boxu nepatří do textu poznámky (ukotvení zvýraznění). */}
        <p className="md-callout-title" data-hl-ignore="">
          <Icon size={16} aria-hidden="true" />
          {title}
        </p>
        {children}
      </aside>
    );
  },
  table: ({ children }) => (
    <div className="md-table">
      <table>{children}</table>
    </div>
  ),
};

const REMARK_PLUGINS: Options['remarkPlugins'] = [remarkGfm, remarkMath];
// Boxy a místa k vybavení před KaTeX (vzorce zůstanou beze změny).
const REHYPE_PLUGINS: Options['rehypePlugins'] = [rehypeCallouts, rehypeCloze, [rehypeKatex, { throwOnError: false, strict: false }]];
/** S kotvami nadpisů: sekce ## / ### obalené do <section data-sec-line> (priority sekcí ve skriptech). */
const REHYPE_PLUGINS_SECTIONS: Options['rehypePlugins'] = [...REHYPE_PLUGINS, rehypeSections];

function headingComponents(prefix: string): Components {
  return {
    h2: ({ node, children }) => (
      <h2 id={node?.position ? headingId(prefix, node.position.start.line) : undefined} className="scroll-mt-6">
        {children}
      </h2>
    ),
    h3: ({ node, children }) => (
      <h3 id={node?.position ? headingId(prefix, node.position.start.line) : undefined} className="scroll-mt-6">
        {children}
      </h3>
    ),
  };
}

export default function MarkdownRenderer({
  children,
  inline,
  className = '',
  headingIdPrefix,
}: {
  children: string;
  inline?: boolean;
  className?: string;
  headingIdPrefix?: string;
}) {
  // Výstup se počítá jen při změně textu: jinak by každé překreslení rodiče znovu parsovalo Markdown
  // a vytvořilo nové komponenty nadpisů a obrázků (React by je odpojil a obrázky by na chvíli ztratily výšku).
  const content = useMemo(() => {
    const normalized = normalizeMath(children);
    const base = inline
      ? { ...BLOCK_COMPONENTS, ...INLINE_COMPONENTS }
      : headingIdPrefix
        ? { ...BLOCK_COMPONENTS, ...headingComponents(headingIdPrefix) }
        : BLOCK_COMPONENTS;
    const components = normalized.includes('![') ? { ...base, ...imageComponents(normalized, !!inline) } : base;
    return (
      <ReactMarkdown urlTransform={urlTransform} remarkPlugins={REMARK_PLUGINS} rehypePlugins={headingIdPrefix && !inline ? REHYPE_PLUGINS_SECTIONS : REHYPE_PLUGINS} components={components}>
        {normalized}
      </ReactMarkdown>
    );
  }, [children, inline, headingIdPrefix]);
  if (inline) return <span className={`md-inline ${className}`}>{content}</span>;
  // data-md-ready: výstup je vykreslený (zvýraznění se neukotvují v náhradním textu, než se renderer načte).
  return (
    <div className={`md ${className}`} data-md-ready="">
      {content}
    </div>
  );
}
