import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { normalizeMath } from '../lib/markdown';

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

export default function MarkdownRenderer({
  children,
  inline,
  className = '',
}: {
  children: string;
  inline?: boolean;
  className?: string;
}) {
  const content = (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[[rehypeKatex, { throwOnError: false, strict: false }]]}
      components={inline ? { ...BLOCK_COMPONENTS, ...INLINE_COMPONENTS } : BLOCK_COMPONENTS}
    >
      {normalizeMath(children)}
    </ReactMarkdown>
  );
  return inline ? <span className={`md-inline ${className}`}>{content}</span> : <div className={`md ${className}`}>{content}</div>;
}
