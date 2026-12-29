import { learningPath, lessonById } from '@open-lang/shared';
import { describe, expect, it } from 'vitest';
import {
  checkDictation,
  dictationOf,
  DICTATION_SENTENCES,
} from '@/lessons/dictation';
import { clearVoices } from '@/speech/speak';

const missed = (english: string, typed: string) =>
  checkDictation(english, typed)
    .filter(({ isHeard }) => !isHeard)
    .map(({ word }) => word);

describe('The sentences of a dictation', () => {
  const office = learningPath('office');

  it('are eight different ones of the stage being learned', () => {
    const next = lessonById('greetings-first-day');
    const sentences = dictationOf(office, next, Math.random);
    const stage = new Set(
      office.stages[0].topics.map(({ id }) => id as string),
    );

    expect(sentences).toHaveLength(DICTATION_SENTENCES);
    expect(new Set(sentences.map(({ english }) => english)).size).toBe(
      DICTATION_SENTENCES,
    );
    for (const { topic } of sentences) {
      expect(stage).toContain(topic);
    }
  });

  it('follow the Member to a later stage, and start over after the last', () => {
    const [, second] = office.stages;
    const [topic] = second.topics;
    const topics = (next: Parameters<typeof dictationOf>[1]) =>
      dictationOf(office, next, () => 0).map((sentence) => sentence.topic);

    const next = { topic: topic.id };
    expect(second.topics.map(({ id }) => id)).toContain(topics(next)[0]);
    expect(office.stages[0].topics.map(({ id }) => id)).toContain(
      topics(undefined)[0],
    );
  });

  it('have no figures, which can be written in two ways', () => {
    for (const stage of office.stages) {
      const next = { topic: stage.topics[0].id };
      for (const { english } of dictationOf(office, next, Math.random)) {
        expect(english).not.toMatch(/\d/);
      }
    }
  });
});

describe('Checking a dictation', () => {
  it('marks the words that were not heard', () => {
    expect(missed('Where are you from?', 'where you from')).toEqual(['are']);
  });

  it('asks for no spelling of a name', () => {
    expect(missed("Hi there! I'm Anna.", 'hi there im ana')).toEqual([]);
    expect(missed('Please call me Caty.', 'please call me')).toEqual([]);
  });

  it('asks for the first word of a sentence, and for I', () => {
    expect(missed('Hello! Nice day. Am I late?', 'day late')).toEqual([
      'Hello!',
      'Nice',
      'Am',
      'I',
    ]);
  });
});

describe('The voices to read English with', () => {
  it('are the clear English ones, not the joke voices of a Mac', () => {
    const voices = [
      { name: 'Bells', lang: 'en-US' },
      { name: 'Samantha', lang: 'en-US' },
      { name: 'Linh', lang: 'vi-VN' },
      { name: 'Google UK English Female', lang: 'en-GB' },
      { name: 'Google français', lang: 'fr-FR' },
    ];

    expect(clearVoices(voices).map(({ name }) => name)).toEqual([
      'Samantha',
      'Google UK English Female',
    ]);
  });
});
