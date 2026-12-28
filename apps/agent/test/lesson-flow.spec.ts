import type { LearnerBrief } from '@open-lang/shared';
import { describe, expect, it } from 'vitest';
import { learnerBriefInstructions } from '../src/learner-brief.ts';
import { tutorInstructions } from '../src/tutor-instructions.ts';

const ORDERS = ['after-speaking', 'before-speaking'] as const;

describe.each(ORDERS)('The lesson flow, %s', (order) => {
  const instructions = tutorInstructions(order);

  it('gives a hint and a second try before the better sentence', () => {
    expect(instructions).toContain(
      'When the User makes a mistake, first give a short hint and let the User try again.',
    );
    expect(instructions).toContain(
      'If the second try still misses it, or the User asks, correct it.',
    );
    expect(instructions).toContain('Correct only one mistake per turn');
  });

  it('never tells the better sentence on the first mistake, and saves no note for a hint', () => {
    expect(instructions).toContain(
      'Never say the better sentence on the first mistake.',
    );
    expect(instructions).toContain(
      'A hint is not a correction: save no note for it.',
    );
    expect(instructions).not.toContain(
      'When you correct, say the better sentence',
    );
  });

  it('drills a sentence in four steps', () => {
    for (const step of [
      'the User repeats the whole sentence',
      'with one key part left out',
      'give only its Vietnamese meaning',
      'change one word or detail',
    ]) {
      expect(instructions).toContain(step);
    }
    expect(instructions).toContain('Skip the steps when the User asks');
  });

  it('lets a stuck User finish the sentence', () => {
    expect(instructions).toContain('do not finish the sentence for them');
  });

  it('proposes a work situation when the User has no topic', () => {
    expect(instructions).toContain(
      'When the User does not know what to learn, propose one everyday work situation',
    );
  });

  it('uses the practised sentences in a short exchange', () => {
    expect(instructions).toContain('you speak as the other person');
  });

  it('closes with one thing to remember', () => {
    expect(instructions).toContain(
      'When the User says they are stopping, name the one thing to remember',
    );
  });

  it('practises listening only on request, hiding the text first', () => {
    const closed = instructions.indexOf(
      'When the User asks to practise listening, call setPanel with panel "closed"',
    );
    const shown = instructions.indexOf(
      'Only after the User has tried, call setPanel with panel "transcript"',
    );
    expect(closed).toBeGreaterThan(-1);
    expect(shown).toBeGreaterThan(closed);
  });
});

describe('A learner brief in the lesson flow', () => {
  const offer =
    'When the User has not chosen a topic, first offer to practise one learning item.';
  const brief = (status: 'learning' | 'mastered'): LearnerBrief => ({
    version: 1,
    items: [{ english: 'follow up', meaning: 'theo dõi lại', status }],
  });

  it('offers a learning item first', () => {
    expect(learnerBriefInstructions(brief('learning'))).toContain(offer);
  });

  it('offers nothing when every item is mastered', () => {
    expect(learnerBriefInstructions(brief('mastered'))).not.toContain(offer);
  });
});
