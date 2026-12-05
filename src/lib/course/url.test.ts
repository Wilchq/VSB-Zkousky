import { describe, expect, it } from 'vitest';
import { isHttpsUrl, isHttpUrl, parseSourceLink, safeLinkUrl, shortUrl, sourceFieldError, sourceFieldWarning } from './url';

describe('isHttpUrl / isHttpsUrl', () => {
  it('přijme jen http(s) s hostitelem', () => {
    expect(isHttpUrl('https://docs.python.org/3/')).toBe(true);
    expect(isHttpUrl(' http://example.com ')).toBe(true);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isHttpUrl('ftp://x.cz')).toBe(false);
    expect(isHttpUrl('https://')).toBe(false);
    expect(isHttpUrl('https://a b.cz')).toBe(false);
    expect(isHttpUrl('docs.python.org')).toBe(false);
  });
  it('https vyžaduje https', () => {
    expect(isHttpsUrl('https://x.cz')).toBe(true);
    expect(isHttpsUrl('http://x.cz')).toBe(false);
  });
});

describe('safeLinkUrl', () => {
  it('jiná schémata než http(s) zahodí', () => {
    expect(safeLinkUrl('https://x.cz/a?b=1')).toBe('https://x.cz/a?b=1');
    expect(safeLinkUrl('javascript:alert(1)')).toBe('');
    expect(safeLinkUrl('data:text/html,<b>')).toBe('');
    expect(safeLinkUrl('mailto:a@b.cz')).toBe('');
    expect(safeLinkUrl('/relativni')).toBe('');
  });
});

describe('parseSourceLink', () => {
  it('samotná adresa', () => {
    expect(parseSourceLink('https://www.example.com/kurz/')).toEqual({ label: 'example.com/kurz', url: 'https://www.example.com/kurz/' });
  });
  it('název – adresa (různé pomlčky)', () => {
    expect(parseSourceLink('Python docs – https://docs.python.org/3/')).toEqual({ label: 'Python docs', url: 'https://docs.python.org/3/' });
    expect(parseSourceLink('CS50 - https://cs50.harvard.edu')).toEqual({ label: 'CS50', url: 'https://cs50.harvard.edu' });
    expect(parseSourceLink('Kniha — díl 2 — https://x.cz')).toEqual({ label: 'Kniha — díl 2', url: 'https://x.cz' });
  });
  it('obyčejný text a nebezpečné adresy nejsou odkaz', () => {
    expect(parseSourceLink('Přednáška 3, str. 12')).toBeNull();
    expect(parseSourceLink('Zlo – javascript:alert(1)')).toBeNull();
    expect(parseSourceLink('')).toBeNull();
    expect(parseSourceLink(undefined)).toBeNull();
  });
});

describe('kontrola pole zdroj', () => {
  it('chyba u jiného schématu než http(s)', () => {
    expect(sourceFieldError('Přednáška 3')).toBeNull();
    expect(sourceFieldError('Docs – https://x.cz')).toBeNull();
    expect(sourceFieldError('Zlo – javascript:alert(1)')).toMatch(/javascript/);
    expect(sourceFieldError('Server – ftp://x.cz')).toMatch(/ftp/);
  });
  it('varování, když adresa nejde zobrazit jako odkaz', () => {
    expect(sourceFieldWarning('Docs https://x.cz')).toMatch(/Název – https/);
    expect(sourceFieldWarning('Docs – https://x.cz')).toBeNull();
    expect(sourceFieldWarning('viz https://x.cz str. 5')).toBeNull();
  });
});

describe('shortUrl', () => {
  it('zkrátí adresu pro zobrazení', () => {
    expect(shortUrl('https://www.x.cz/')).toBe('x.cz');
  });
});
