import { forwardRef, useImperativeHandle, useRef, useState, type TextareaHTMLAttributes } from 'react';
import { imageFilesFrom, imagesToMarkdown } from './imageActions';

export interface ImageTextareaHandle {
  insertImages: (files: File[]) => Promise<void>;
}

type Props = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'value' | 'onChange'> & {
  value: string;
  onValueChange: (value: string) => void;
};

/**
 * Textarea pro Markdown, do které jde vložit obrázek přes Ctrl+V nebo přetažením.
 * Obrázek se zpracuje, uloží a na místo kurzoru se vloží `![popis](obrazek:<id>)`.
 */
export const ImageTextarea = forwardRef<ImageTextareaHandle, Props>(function ImageTextarea({ value, onValueChange, className = '', ...rest }, ref) {
  const area = useRef<HTMLTextAreaElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);

  async function insertImages(files: File[]) {
    if (files.length === 0) return;
    const el = area.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    setBusy(true);
    try {
      const snippets = await imagesToMarkdown(files);
      if (snippets.length === 0) return;
      const before = value.slice(0, start);
      const after = value.slice(end);
      const pad = before && !before.endsWith('\n') ? '\n\n' : '';
      const insert = `${pad}${snippets.join('\n\n')}\n\n`;
      onValueChange(before + insert + after);
      requestAnimationFrame(() => {
        const pos = (before + insert).length;
        el?.focus();
        el?.setSelectionRange(pos, pos);
      });
    } finally {
      setBusy(false);
    }
  }

  useImperativeHandle(ref, () => ({ insertImages }));

  return (
    <textarea
      {...rest}
      ref={area}
      value={value}
      aria-busy={busy}
      onChange={(e) => onValueChange(e.target.value)}
      onPaste={(e) => {
        const files = imageFilesFrom(e.clipboardData);
        if (files.length > 0) {
          e.preventDefault();
          void insertImages(files);
        }
      }}
      onDragOver={(e) => {
        if ([...e.dataTransfer.types].includes('Files')) {
          e.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        setDragging(false);
        const files = imageFilesFrom(e.dataTransfer);
        if (files.length > 0) {
          e.preventDefault();
          void insertImages(files);
        }
      }}
      className={`${className} ${dragging ? 'border-accent ring-2 ring-accent' : ''}`}
    />
  );
});
