import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import type { CardImage } from '../../lib/model';
import { openImageViewer } from '../../store/viewer';
import { inputClass, labelClass } from '../styles';
import { captionFromFileName, imageFilesFrom, storeImageFiles } from './imageActions';
import { StoredImage } from './StoredImage';

interface CardImageFieldProps {
  value: CardImage | undefined;
  onChange: (value: CardImage | undefined) => void;
}

/** Pole „Obrázek u otázky“: vložit (Ctrl+V), přetáhnout nebo vybrat; náhled, popis, odebrání. */
export function CardImageField({ value, onChange }: CardImageFieldProps) {
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function setFromFiles(files: File[]) {
    const file = files[0];
    if (!file) return;
    setBusy(true);
    try {
      const [stored] = await storeImageFiles([file]);
      if (stored) onChange({ imageId: stored.imageId, alt: value?.alt || captionFromFileName(stored.fileName) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className={labelClass} id="card-image-label">
        Obrázek u otázky <span className="font-normal text-muted">(nepovinné – zobrazí se nad otázkou)</span>
      </p>
      {value ? (
        <div className="flex flex-wrap items-start gap-4 rounded-xl border border-border bg-surface p-3">
          <StoredImage
            imageId={value.imageId}
            alt={value.alt}
            variant="thumb"
            className="w-40"
            onOpen={(el) => openImageViewer([{ imageId: value.imageId, caption: value.alt }], 0, el)}
          />
          <div className="min-w-0 flex-1 space-y-2">
            <label htmlFor="card-image-alt" className="block text-sm font-semibold">
              Popis obrázku <span className="font-normal text-muted">(nesmí prozradit odpověď)</span>
            </label>
            <input id="card-image-alt" className={inputClass} value={value.alt} onChange={(e) => onChange({ ...value, alt: e.target.value })} />
            <button
              type="button"
              onClick={() => onChange(undefined)}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm font-medium text-danger hover:bg-danger/10"
            >
              <Trash2 size={16} aria-hidden="true" />
              Odebrat obrázek
            </button>
          </div>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          aria-labelledby="card-image-label"
          aria-busy={busy}
          onClick={() => input.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              input.current?.click();
            }
          }}
          onPaste={(e) => {
            const files = imageFilesFrom(e.clipboardData);
            if (files.length) {
              e.preventDefault();
              void setFromFiles(files);
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void setFromFiles(imageFilesFrom(e.dataTransfer));
          }}
          className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-sm text-muted hover:border-accent hover:text-text ${
            dragging ? 'border-accent bg-accent-soft' : 'border-border'
          }`}
        >
          <ImagePlus size={20} aria-hidden="true" />
          {busy ? 'Zpracovávám…' : 'Vyber obrázek, přetáhni ho sem, nebo sem klikni a stiskni Ctrl+V'}
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="image/webp,image/png,image/jpeg,image/svg+xml"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = '';
          void setFromFiles(files);
        }}
      />
    </div>
  );
}
