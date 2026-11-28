import { describe, expect, it } from 'vitest';
import { sha256Hex } from './hash';

describe('sha256Hex', () => {
  it('známá hodnota', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('různý text = různý hash', async () => {
    expect(await sha256Hex('Buňka')).not.toBe(await sha256Hex('Bunka'));
  });
});
