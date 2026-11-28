import { describe, expect, it } from 'vitest';
import { createBackup } from './backup';
import { SAMPLE_BACKUP_DATA } from './backup.fixture';
import { createBackupZip, readBackupFile } from './backupZip';
import { sha256BytesHex } from './hash';
import { concatChunks, createZip, strToU8 } from './zip';

const svg = strToU8('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');

async function dataWithRealImage() {
  const id = await sha256BytesHex(svg);
  return {
    data: {
      ...SAMPLE_BACKUP_DATA,
      images: [{ id, mime: 'image/svg+xml' as const, width: 10, height: 10, bytes: svg.length, createdAt: 1 }],
      topicImages: [{ ...SAMPLE_BACKUP_DATA.topicImages[0], imageId: id }],
    },
    id,
  };
}

describe('záloha ZIP', () => {
  it('tam a zpět včetně obrázků', async () => {
    const { data, id } = await dataWithRealImage();
    let progress = 0;
    const chunks = await createBackupZip(createBackup(data, 1000), async () => svg, (p) => (progress = p));
    expect(progress).toBe(1);
    const result = await readBackupFile(concatChunks(chunks));
    expect(result.errors).toEqual([]);
    expect(result.backup?.data).toEqual(data);
    expect(result.imageData.get(id)).toEqual(svg);
  });

  it('chybějící obrázek nebo nesedící hash = chyba', async () => {
    const { data } = await dataWithRealImage();
    const backup = createBackup(data, 1000);
    const bad = await createBackupZip(backup, async () => strToU8('<svg>jiný</svg>'));
    expect((await readBackupFile(concatChunks(bad))).errors[0]).toMatch(/nesedí kontrolní součet/);
    const missing = await createZip([{ path: 'zaloha.json', compress: true, load: async () => strToU8(JSON.stringify(backup)) }]);
    expect((await readBackupFile(concatChunks(missing))).errors[0]).toMatch(/v záloze chybí/);
  });

  it('stará záloha JSON se načte jako dřív', async () => {
    const json = strToU8(JSON.stringify(createBackup(SAMPLE_BACKUP_DATA, 1000)));
    const r = await readBackupFile(json);
    expect(r.errors).toEqual([]);
    expect(r.imageData.size).toBe(0);
  });

  it('ZIP bez zaloha.json', async () => {
    const zip = await createZip([{ path: 'balicek.json', compress: true, load: async () => strToU8('{}') }]);
    expect((await readBackupFile(concatChunks(zip))).errors[0]).toMatch(/chybí zaloha\.json/);
  });
});
