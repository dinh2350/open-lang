import { useSyncExternalStore } from 'react';
import type { MicLevel } from './mic-level';

/** What the microphone hears, as bars: proof to both sides that it listens. */
export function Waveform({ level }: { readonly level: MicLevel }) {
  const levels = useSyncExternalStore(level.subscribe, level.current);
  return (
    <svg
      className="meeting-wave"
      viewBox={`0 0 ${String(levels.length * 6)} 32`}
      aria-hidden
    >
      {levels.map((loudness, index) => {
        const height = Math.max(3, loudness * 30);
        return (
          <rect
            // Each bar is a place on the line; the sound moves through them.
            key={`bar-${String(index)}`}
            x={index * 6 + 1.5}
            y={16 - height / 2}
            width={3}
            height={height}
            rx={1.5}
          />
        );
      })}
    </svg>
  );
}
