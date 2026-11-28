import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { normalizeMath } from '../lib/markdown';
import { headingId } from '../lib/toc';

const INLINE_COMPONENTS: Components = {
  p: ({ children }) => <>{children}</>,
};

const BLOCK_COMPONENTS: Components = {
  a: ({ children, href }) => (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="md-table">
      <table>{children}</table>
    </div>
  ),
};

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
  const components = inline
    ? { ...BLOCK_COMPONENTS, ...INLINE_COMPONENTS }
    : headingIdPrefix
      ? { ...BLOCK_COMPONENTS, ...headingComponents(headingIdPrefix) }
      : BLOCK_COMPONENTS;
  const content = (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
      components={components}
    >
      {normalizeMath(children)}
    </ReactMarkdown>
  );
  return inline ? <span className={`md-inline ${className}`}>{content}</span> : <div className={`md ${className}`}>{content}</div>;
}
