/** What the translation model hears: 16-bit samples, 16 000 a second. */
export const HEARD_RATE = 16_000;

/** What it speaks: 16-bit samples, 24 000 a second. */
export const SPOKEN_RATE = 24_000;

const FULL_SCALE = 32_768;
const BYTES_PER_SAMPLE = 2;

/**
 * Brings microphone samples down to `HEARD_RATE`, each new one the average of
 * those it stands for, as 16-bit little-endian bytes.
 */
export function toHeardPcm(
  samples: Float32Array,
  sampleRate: number,
): Uint8Array {
  const step = sampleRate / HEARD_RATE;
  const count = Math.floor(samples.length / step);
  const view = new DataView(new ArrayBuffer(count * BYTES_PER_SAMPLE));
  for (let place = 0; place < count; place += 1) {
    const from = Math.floor(place * step);
    const to = Math.max(from + 1, Math.floor((place + 1) * step));
    let sum = 0;
    for (const sample of samples.subarray(from, to)) sum += sample;
    const loudness = Math.max(-1, Math.min(1, sum / (to - from)));
    view.setInt16(
      place * BYTES_PER_SAMPLE,
      Math.round(loudness * (FULL_SCALE - 1)),
      true,
    );
  }
  return new Uint8Array(view.buffer);
}

/** Silence, as the translation model hears it. */
export function silentPcm(seconds: number): Uint8Array {
  return new Uint8Array(seconds * HEARD_RATE * BYTES_PER_SAMPLE);
}

/** Reads the 16-bit samples the model speaks. */
export function fromSpokenPcm(base64: string): Float32Array<ArrayBuffer> {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  const samples = new Float32Array(Math.floor(bytes.length / BYTES_PER_SAMPLE));
  for (let place = 0; place < samples.length; place += 1) {
    samples[place] = view.getInt16(place * BYTES_PER_SAMPLE, true) / FULL_SCALE;
  }
  return samples;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

/** How loud 16-bit PCM is: 0 for silence, 1 for a voice close by. */
export function loudnessOf(pcm: Uint8Array): number {
  const samples = new Int16Array(
    pcm.buffer,
    pcm.byteOffset,
    Math.floor(pcm.byteLength / 2),
  );
  if (samples.length === 0) return 0;
  let energy = 0;
  for (const sample of samples) energy += (sample / 32_768) ** 2;
  // A voice at a table is far below full scale; the root lifts it into sight.
  return Math.min(1, Math.sqrt(Math.sqrt(energy / samples.length)) * 1.3);
}
