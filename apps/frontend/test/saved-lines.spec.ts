import type { MeetingLine } from '@open-lang/shared';
import { describe, expect, it } from 'vitest';
import { SavedLines } from '@/meetings/saved-lines';

const lineOf = (id: string, original = 'Chào.'): MeetingLine => ({
  id,
  speaker: 'me',
  original,
  translated: '',
  startedAt: '2027-01-01T02:00:00.000Z',
});

describe('SavedLines', () => {
  it('sends only what is new or has grown', async () => {
    let lines = [lineOf('a'), lineOf('b')];
    const sent: string[][] = [];
    const saved = new SavedLines(
      [lineOf('a')],
      () => lines,
      (batch) => {
        sent.push(batch.map(({ id }) => id));
        return Promise.resolve();
      },
    );

    await saved.save();
    await saved.save();
    lines = [lineOf('a', 'Chào anh.'), lineOf('b')];
    await saved.save();

    expect(sent).toEqual([['b'], ['a']]);
  });

  it('sends at most 50 at once, one request after the other', async () => {
    const lines = Array.from({ length: 51 }, (_, n) => lineOf(String(n)));
    const sizes: number[] = [];
    const saved = new SavedLines(
      [],
      () => lines,
      (batch) => {
        sizes.push(batch.length);
        return Promise.resolve();
      },
    );

    await Promise.all([saved.save(), saved.save()]);

    expect(sizes).toEqual([50, 1]);
  });

  it('keeps what could not be sent for the next time', async () => {
    let isDown = true;
    const saved = new SavedLines(
      [],
      () => [lineOf('a')],
      () => (isDown ? Promise.reject(new Error('down')) : Promise.resolve()),
    );

    await expect(saved.save()).rejects.toThrow('down');
    isDown = false;
    await expect(saved.save()).resolves.toBeUndefined();
  });
});
