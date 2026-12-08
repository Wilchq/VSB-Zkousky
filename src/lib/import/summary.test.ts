import { describe, expect, it } from 'vitest';
import { describeImportResult, describeMapPlan } from './summary';

const t = (newCards = 0, updatedCards = 0, newNotes = 0, newLessons = 0, updatedLessons = 0) => ({
  newCards,
  updatedCards,
  unchangedCards: 0,
  newNotes,
  updatedNotes: 0,
  unchangedNotes: 0,
  newGallery: 0,
  updatedGallery: 0,
  unchangedGallery: 0,
  newLessons,
  updatedLessons,
  unchangedLessons: 0,
});

describe('souhrn importu', () => {
  it('tvary podle čísla', () => {
    expect(describeImportResult('Biologie', t(12))).toBe('Přidáno 12 nových karet do předmětu Biologie.');
    expect(describeImportResult('Biologie', t(1))).toBe('Přidána 1 nová karta do předmětu Biologie.');
    expect(describeImportResult('Biologie', t(3))).toBe('Přidány 3 nové karty do předmětu Biologie.');
  });
  it('kombinace', () => {
    expect(describeImportResult('Bio', t(2, 5, 1))).toBe('Přidány 2 nové karty do předmětu Bio, aktualizováno 5 karet, přidáno 1 nová poznámka.');
    expect(describeImportResult('Bio', t(0, 3))).toBe('Aktualizovány 3 karty v předmětu Bio.');
  });
  it('lekce', () => {
    expect(describeImportResult('Bio', t(0, 0, 0, 3))).toBe('Přidány 3 nové lekce do předmětu Bio.');
    expect(describeImportResult('Bio', t(4, 0, 0, 1, 2))).toBe('Přidány 4 nové karty do předmětu Bio, přidáno 1 nová lekce, aktualizováno 2 lekce.');
    expect(describeImportResult('Bio', t(0, 0, 0, 0, 5))).toBe('Aktualizováno 5 lekcí v předmětu Bio.');
  });
  it('nic nového', () => {
    expect(describeImportResult('Bio', t())).toBe('Předmět Bio je aktuální, nic nového.');
    expect(describeImportResult('Python', t())).toBe('Předmět Python je aktuální, nic nového.');
    expect(describeImportResult('Python', t(), 'course')).toBe('Kurz Python je aktuální, nic nového.');
    expect(describeImportResult('Python', t(0, 0, 0, 3), 'course')).toBe('Přidány 3 nové lekce do kurzu Python.');
    expect(describeImportResult('Python', t(0, 2), 'course')).toBe('Aktualizovány 2 karty v kurzu Python.');
  });
  it('mapa v náhledu a ve výsledku', () => {
    const m = { newNodes: 12, updatedNodes: 1, unchangedNodes: 3, newEdges: 30, updatedEdges: 0, unchangedEdges: 2 };
    expect(describeMapPlan(m)).toBe('přibude 12 uzlů a 30 vazeb · aktualizace: 1 uzel · beze změny 5');
    expect(describeImportResult('Bio', t(), 'subject', m)).toBe('Myšlenková mapa – nové: 12 uzlů a 30 vazeb; upravené: 1 uzel.');
    expect(describeImportResult('Bio', t(2), 'subject', { ...m, newNodes: 0, updatedNodes: 0, newEdges: 1 })).toBe(
      'Přidány 2 nové karty do předmětu Bio. Myšlenková mapa – nové: 1 vazba.',
    );
  });
});
