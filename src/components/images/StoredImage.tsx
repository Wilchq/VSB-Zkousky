import type { CSSProperties } from 'react';
import { ImageOff } from 'lucide-react';
import { useImage } from './imageUrls';

interface StoredImageProps {
  imageId: string;
  alt: string;
  variant?: 'full' | 'thumb';
  className?: string;
  /** Omezení výšky (např. 45vh u karet). */
  maxHeight?: string;
  onOpen?: (el: HTMLElement) => void;
}

/**
 * Obrázek z databáze: líné načítání, pevný poměr stran podle rozměrů (bez poskakování),
 * rámeček „Obrázek chybí“ místo chyby, kliknutím prohlížeč.
 */
export function StoredImage({ imageId, alt, variant = 'full', className = '', maxHeight, onOpen }: StoredImageProps) {
  const { url, meta, missing } = useImage(imageId, variant);
  if (missing) {
    return (
      <span className={`inline-flex items-center gap-2 rounded-lg border border-dashed border-border bg-surface-2 px-4 py-6 text-sm text-muted ${className}`} role="img" aria-label={`Obrázek chybí: ${alt}`}>
        <ImageOff size={18} aria-hidden="true" />
        Obrázek chybí
      </span>
    );
  }
  const style: CSSProperties = {
    aspectRatio: meta ? `${meta.width} / ${meta.height}` : undefined,
    maxHeight,
    width: maxHeight && meta ? `min(100%, calc(${maxHeight} * ${meta.width / meta.height}))` : undefined,
  };
  const img = url ? (
    <img src={url} alt={alt} loading="lazy" decoding="async" className="block h-full w-full rounded-lg object-contain" />
  ) : (
    <span className="block h-full w-full animate-pulse rounded-lg bg-surface-2" />
  );
  if (!onOpen) {
    return (
      <span className={`block max-w-full ${className}`} style={style}>
        {img}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => onOpen(e.currentTarget)}
      className={`block max-w-full cursor-zoom-in rounded-lg ${className}`}
      style={style}
      aria-label={alt ? `Zvětšit obrázek: ${alt}` : 'Zvětšit obrázek'}
      title="Zvětšit"
    >
      {img}
    </button>
  );
}
