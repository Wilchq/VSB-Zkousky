import { describe, expect, it } from 'vitest';
import { gradeFor, validateGradeScale } from './grading';

describe('stupnice známek', () => {
  it('výchozí stupnice 90/75/60/45', () => {
    expect(gradeFor(100)).toBe(1);
    expect(gradeFor(90)).toBe(1);
    expect(gradeFor(89.9)).toBe(2);
    expect(gradeFor(75)).toBe(2);
    expect(gradeFor(60)).toBe(3);
    expect(gradeFor(45)).toBe(4);
    expect(gradeFor(44)).toBe(5);
    expect(gradeFor(0)).toBe(5);
  });
  it('vlastní stupnice', () => {
    expect(gradeFor(80, [95, 85, 70, 50])).toBe(3);
  });
  it('validace: hranice musí klesat a být 0–100', () => {
    expect(validateGradeScale([90, 75, 60, 45])).toEqual([]);
    expect(validateGradeScale([90, 90, 60, 45])).toEqual(['Hranice pro známku 2 (90 %) musí být nižší než pro známku 1 (90 %).']);
    expect(validateGradeScale([90, 75, 80, 45])).toHaveLength(1);
    expect(validateGradeScale([120, 75, 60, 45])).toContain('Hranice pro známku 1 musí být číslo 0–100.');
    expect(validateGradeScale([90, 75])).toHaveLength(1);
  });
});
