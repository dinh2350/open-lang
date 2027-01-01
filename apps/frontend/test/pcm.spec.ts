import { describe, expect, it } from 'vitest';
import { fromSpokenPcm, toBase64, toHeardPcm } from '@/meetings/pcm';

const samplesOf = (bytes: Uint8Array) => [...new Int16Array(bytes.buffer)];

describe('PCM', () => {
  it('brings 48 000 samples a second down to 16 000, by their average', () => {
    const samples = Float32Array.from([0, 0.5, 1, -1, -1, -1]);

    expect(samplesOf(toHeardPcm(samples, 48_000))).toEqual([16384, -32767]);
  });

  it('handles a rate that is no multiple, and sound that is too loud', () => {
    const pcm = toHeardPcm(new Float32Array(441).fill(2), 44_100);

    expect(samplesOf(pcm)).toHaveLength(160);
    expect(samplesOf(pcm).every((sample) => sample === 32_767)).toBe(true);
  });

  it('reads back what it writes', () => {
    const base64 = toBase64(
      new Uint8Array(new Int16Array([16384, -32768]).buffer),
    );

    expect([...fromSpokenPcm(base64)]).toEqual([0.5, -1]);
  });
});
