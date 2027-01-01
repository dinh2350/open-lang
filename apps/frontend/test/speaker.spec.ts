import { describe, expect, it } from 'vitest';
import { Speaker } from '@/meetings/speaker';
import { browserHasAudio, spokenPcm } from './fake-audio';

describe('Speaker', () => {
  it('plays speech piece after piece', () => {
    const audio = browserHasAudio();
    const speaker = new Speaker(new AudioContext());

    speaker.play(spokenPcm(0.25, 0.5));
    speaker.play(spokenPcm(0.25, 0.5));
    audio.currentTime = 2;
    speaker.play(spokenPcm(0.25, 0.5));

    expect(audio.played).toEqual([0, 0.25, 2]);
  });

  it('skips silence, but for a short breath in what is being said', () => {
    const audio = browserHasAudio();
    const speaker = new Speaker(new AudioContext());

    speaker.play(spokenPcm(0.25, 0));
    expect(audio.played).toEqual([]);

    speaker.play(spokenPcm(0.25, 0.5));
    speaker.play(spokenPcm(0.25, 0));
    speaker.play(spokenPcm(0.25, 0));
    speaker.play(spokenPcm(0.25, 0.5));
    expect(audio.played).toEqual([0, 0.25, 0.5]);
  });

  it('cuts what is being said when it is turned off, and plays nothing more', () => {
    const audio = browserHasAudio();
    const speaker = new Speaker(new AudioContext());
    speaker.play(spokenPcm(0.25, 0.5));

    speaker.turn(false);
    speaker.play(spokenPcm(0.25, 0.5));
    expect(audio).toMatchObject({ cut: 1, played: [0] });

    speaker.turn(true);
    speaker.play(spokenPcm(0.25, 0.5));
    expect(audio.played).toEqual([0, 0]);
  });
});
