import { describe, expect, it } from 'vitest';
import { needsBackupReminder } from './backupReminder';

const DAY = 86_400_000;

describe('připomínka zálohy', () => {
  it('bez vlastních dat nic', () => {
    expect(needsBackupReminder({ hasOwnData: false, now: 0 })).toBe(false);
  });
  it('žádná záloha', () => {
    expect(needsBackupReminder({ hasOwnData: true, now: 0 })).toBe(true);
  });
  it('záloha mladší / starší než 7 dní', () => {
    expect(needsBackupReminder({ hasOwnData: true, lastBackupAt: 0, now: 6 * DAY })).toBe(false);
    expect(needsBackupReminder({ hasOwnData: true, lastBackupAt: 0, now: 8 * DAY })).toBe(true);
  });
});
