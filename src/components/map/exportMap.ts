import { downloadBlob } from '../browser';

/** Vlastnosti, které se při exportu přepíší z vypočtených stylů do atributů (CSS proměnné motivu mimo aplikaci nefungují). */
const PROPS = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linejoin', 'paint-order', 'opacity', 'font-size', 'font-weight', 'font-family'] as const;

/**
 * Samostatné SVG z plátna mapy: všechny uzly (ne jen výřez), barvy aktuálního motivu vepsané do atributů,
 * bez ovládacích prvků (sbalení, úchyt). `bounds` = hranice uzlů ve světových souřadnicích.
 */
export function standaloneSvg(svg: SVGSVGElement, bounds: { minX: number; minY: number; maxX: number; maxY: number }, title: string): { markup: string; width: number; height: number } {
  const pad = 40;
  const width = Math.ceil(bounds.maxX - bounds.minX + pad * 2);
  const height = Math.ceil(bounds.maxY - bounds.minY + pad * 2);
  const clone = svg.cloneNode(true) as SVGSVGElement;
  // Styly z živého stromu (klon není v dokumentu) – prochází se souběžně.
  const live = [svg, ...svg.querySelectorAll('*')];
  const copies = [clone, ...clone.querySelectorAll('*')];
  live.forEach((el, i) => {
    const copy = copies[i];
    if (!(copy instanceof SVGElement)) return;
    const cs = getComputedStyle(el);
    for (const p of PROPS) {
      const v = cs.getPropertyValue(p);
      if (v) copy.setAttribute(p, v);
    }
    copy.removeAttribute('class');
    copy.removeAttribute('style');
  });
  clone.querySelectorAll('[data-export-skip], title').forEach((el) => el.remove());
  clone.querySelector('.map-bg, rect[data-map-bg]')?.remove();
  const viewport = clone.querySelector('[data-map-viewport]');
  viewport?.setAttribute('transform', `translate(${pad - bounds.minX},${pad - bounds.minY})`);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));
  clone.setAttribute('viewBox', `0 0 ${width} ${height}`);
  clone.removeAttribute('tabindex');
  clone.removeAttribute('role');
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('width', '100%');
  bg.setAttribute('height', '100%');
  bg.setAttribute('fill', getComputedStyle(document.body).backgroundColor || '#ffffff');
  clone.insertBefore(bg, clone.firstChild);
  const titleEl = document.createElementNS('http://www.w3.org/2000/svg', 'title');
  titleEl.textContent = title;
  clone.insertBefore(titleEl, clone.firstChild);
  return { markup: new XMLSerializer().serializeToString(clone), width, height };
}

export function fileBase(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'mapa'
  );
}

export function downloadSvg(markup: string, name: string): void {
  downloadBlob(`${fileBase(name)}-mapa.svg`, new Blob([markup], { type: 'image/svg+xml' }));
}

/** PNG ve dvojnásobném rozlišení (nejvýš 8000 px na stranu). */
export async function downloadPng(markup: string, width: number, height: number, name: string): Promise<void> {
  const scale = Math.min(2, 8000 / Math.max(width, height));
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Obrázek mapy se nepodařilo vykreslit.'));
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Prohlížeč neumí kreslit do plátna.');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('PNG se nepodařilo vytvořit.');
    downloadBlob(`${fileBase(name)}-mapa.png`, blob);
  } finally {
    URL.revokeObjectURL(url);
  }
}
