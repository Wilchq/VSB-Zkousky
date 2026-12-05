import { describe, expect, it } from 'vitest';
import { codeLanguageLabel, languageFromClassName, normalizeCodeLanguage } from './codeLanguage';

describe('jazyk bloku kódu', () => {
  it('normalizuje názvy a zkratky', () => {
    expect(normalizeCodeLanguage('python')).toBe('python');
    expect(normalizeCodeLanguage('Py')).toBe('python');
    expect(normalizeCodeLanguage('tsx')).toBe('typescript');
    expect(normalizeCodeLanguage('C++')).toBe('cpp');
    expect(normalizeCodeLanguage('html')).toBe('xml');
    expect(normalizeCodeLanguage('shell')).toBe('bash');
  });
  it('neznámý nebo prázdný jazyk = bez zvýraznění', () => {
    expect(normalizeCodeLanguage('brainfuck')).toBeNull();
    expect(normalizeCodeLanguage('')).toBeNull();
    expect(normalizeCodeLanguage(undefined)).toBeNull();
    expect(normalizeCodeLanguage('__proto__')).toBeNull();
    expect(normalizeCodeLanguage('constructor')).toBeNull();
  });
  it('jazyk z třídy language-xxx', () => {
    expect(languageFromClassName('language-python')).toBe('python');
    expect(languageFromClassName(['hljs', 'language-js'])).toBe('js');
    expect(languageFromClassName('foo')).toBeNull();
    expect(languageFromClassName(undefined)).toBeNull();
  });
  it('popisek jazyka', () => {
    expect(codeLanguageLabel('py')).toBe('Python');
    expect(codeLanguageLabel('cpp')).toBe('C++');
    expect(codeLanguageLabel('pseudokod')).toBe('pseudokod');
  });
});
