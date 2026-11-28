import { useRef } from 'react';
import type { Card } from '../../lib/model';
import { openImageViewer } from '../../store/viewer';
import { useStudyKeys } from '../review/keyboard';
import { StoredImage } from './StoredImage';

/** Obrázek nad otázkou (opakování, kvíz, test). Klávesa O ho otevře v prohlížeči. */
export function CardQuestionImage({ card }: { card: Card }) {
  const wrapper = useRef<HTMLDivElement>(null);
  const image = card.image;
  const open = (el?: HTMLElement | null) => {
    if (image) openImageViewer([{ imageId: image.imageId, caption: image.alt, source: card.source }], 0, el ?? wrapper.current);
  };
  useStudyKeys((e) => {
    if (image && (e.key === 'o' || e.key === 'O')) {
      e.preventDefault();
      open(wrapper.current?.querySelector('button'));
    }
  });
  if (!image) return null;
  return (
    <div ref={wrapper} className="mb-4 flex justify-center">
      <StoredImage imageId={image.imageId} alt={image.alt} maxHeight="45vh" onOpen={(el) => open(el)} />
    </div>
  );
}
