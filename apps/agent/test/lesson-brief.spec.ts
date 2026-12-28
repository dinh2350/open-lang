import { LESSONS } from '@open-lang/shared';
import { describe, expect, it } from 'vitest';
import { lessonInstructions } from '../src/lesson-brief.ts';
import { tutorInstructions } from '../src/tutor-instructions.ts';

const lesson = LESSONS[0];

describe('A lesson of the path in the tutor instructions', () => {
  it('has the tutor teach each sentence, in order, one per line', () => {
    const lines = lessonInstructions(lesson);

    expect(lines).toContain('Teach these sentences in order.');
    expect(lines.filter((line) => line.startsWith('- '))).toEqual(
      lesson.sentences.map(
        ({ english, meaning }) => `- ${english} = ${meaning}`,
      ),
    );
  });

  it('adds nothing without a lesson', () => {
    expect(lessonInstructions(undefined)).toEqual([]);
  });

  it('is in the instructions of the lesson the brief names', () => {
    const plain = tutorInstructions('after-speaking');
    const named = tutorInstructions('after-speaking', {
      version: 1,
      items: [],
      lessonId: lesson.id,
    });

    expect(named).toContain('Teach these sentences in order.');
    expect(named.startsWith(plain)).toBe(true);
    expect(plain).not.toContain('Teach these sentences in order.');
  });
});
