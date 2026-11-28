import { describe, expect, it } from 'vitest';
import {
  collectCardImageRefs,
  collectImageRefs,
  detectImageMime,
  fitWithin,
  imageUrl,
  markdownImages,
  needsConversion,
  parseImageUrl,
  rewriteImageTargets,
  svgSize,
} from './images';

const A = 'a'.repeat(64);
const B = 'b'.repeat(64);

describe('odkazy na obrázky', () => {
  it('obrazek:<id>', () => {
    expect(imageUrl(A)).toBe(`obrazek:${A}`);
    expect(parseImageUrl(`obrazek:${A}`)).toBe(A);
    expect(parseImageUrl('obrazek:neplatne')).toBeNull();
    expect(parseImageUrl('https://x/y.png')).toBeNull();
  });

  it('collectImageRefs: víc obrázků, titulky, mezery v alt, bez duplicit, jen interní', () => {
    const md = `Text ![Schéma  buňky ](obrazek:${A} "titulek") a ![x](obrazky/a.webp)\n![](obrazek:${B})\n![znovu](<obrazek:${A}>)`;
    expect(collectImageRefs(md)).toEqual([A, B]);
    expect(markdownImages(md).map((i) => i.alt)).toEqual(['Schéma  buňky', 'x', '', 'znovu']);
    expect(collectImageRefs(undefined, '', 'bez obrázků')).toEqual([]);
  });

  it('obrázky karty: pole image + Markdown ve všech polích', () => {
    expect(
      collectCardImageRefs({
        type: 'mcq',
        question: 'Q',
        options: ['a', `![m](obrazek:${B})`],
        correctIndex: 0,
        tags: [],
        image: { imageId: A, alt: 'x' },
      }),
    ).toEqual([A, B]);
  });

  it('přepis cest z balíčku na interní odkazy', () => {
    const map = new Map([['obrazky/a.webp', `obrazek:${A}`]]);
    expect(rewriteImageTargets('![x](obrazky/a.webp "t") ![y](obrazky/jiny.png)', map)).toBe(`![x](obrazek:${A} "t") ![y](obrazky/jiny.png)`);
  });
});

describe('typ podle obsahu a rozměry', () => {
  it('magic bytes', () => {
    expect(detectImageMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('image/png');
    expect(detectImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(detectImageMime(new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50]))).toBe('image/webp');
    expect(detectImageMime(new TextEncoder().encode('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe('image/svg+xml');
    expect(detectImageMime(new TextEncoder().encode('%PDF-1.7'))).toBeNull();
    expect(detectImageMime(new TextEncoder().encode('<html><svg></svg></html>'))).toBeNull();
  });
  it('rozměry SVG', () => {
    expect(svgSize('<svg width="200" height="100">')).toEqual({ width: 200, height: 100 });
    expect(svgSize('<svg viewBox="0 0 400 300">')).toEqual({ width: 400, height: 300 });
    expect(svgSize('<svg width="800" viewBox="0 0 400 300">')).toEqual({ width: 800, height: 600 });
  });
  it('kdy převádět a jak zmenšit', () => {
    expect(needsConversion('image/png', 2500, 1000, 100)).toBe(true);
    expect(needsConversion('image/jpeg', 1000, 800, 2 * 1024 * 1024)).toBe(true);
    expect(needsConversion('image/png', 1000, 800, 100_000)).toBe(false);
    expect(needsConversion('image/svg+xml', 5000, 5000, 9e9)).toBe(false);
    expect(fitWithin(4000, 2000, 2000)).toEqual({ width: 2000, height: 1000 });
    expect(fitWithin(300, 200, 400)).toEqual({ width: 300, height: 200 });
  });
});
