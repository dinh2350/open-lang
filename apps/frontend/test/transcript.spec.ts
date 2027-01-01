import { describe, expect, it } from 'vitest';
import { Transcript } from '@/meetings/transcript';

/** A Transcript with a clock the test moves. */
function transcriptAt() {
  const clock = { ms: Date.parse('2027-01-01T02:00:00.000Z') };
  const transcript = new Transcript([], () => clock.ms);
  const said = () =>
    transcript
      .current()
      .map(({ speaker, original, translated }) => [
        speaker,
        original,
        translated,
      ]);
  return { clock, transcript, said };
}

describe('Transcript', () => {
  it('joins the pieces of one thought, and its translation beside it', () => {
    const { transcript, said } = transcriptAt();

    transcript.heard('me', ' Chào');
    transcript.translated('me', 'Hello');
    transcript.heard('me', ' anh.');
    transcript.translated('me', ' there.');

    expect(said()).toEqual([['me', 'Chào anh.', 'Hello there.']]);
  });

  it('closes the gaps Gemini leaves inside Japanese and Chinese, and no others', () => {
    const { transcript, said } = transcriptAt();

    for (const piece of [
      '5%は',
      ' 高',
      ' すぎま',
      ' す 。',
      ' 3',
      ' 月末',
      ' か ?',
    ]) {
      transcript.heard('them', piece);
    }
    transcript.translated('them', 'Anh 田中 nói 5% là cao.');
    transcript.heard('me', '네, 3 월 말');

    expect(said()).toEqual([
      ['them', '5%は高すぎます。3月末か?', 'Anh 田中 nói 5% là cao.'],
      ['me', '네, 3 월 말', ''],
    ]);
  });

  it('begins a line when the other side speaks, and when they answer', () => {
    const { transcript, said } = transcriptAt();

    transcript.heard('me', 'Chào anh.');
    transcript.heard('them', 'Hi.');
    // The translation comes later than what was said.
    transcript.translated('me', 'Hello.');
    transcript.translated('them', 'Chào.');
    transcript.heard('me', 'Mời ngồi.');
    transcript.translated('me', 'Have a seat.');

    expect(said()).toEqual([
      ['me', 'Chào anh.', 'Hello.'],
      ['them', 'Hi.', 'Chào.'],
      ['me', 'Mời ngồi.', 'Have a seat.'],
    ]);
  });

  it('begins a line after a pause', () => {
    const { clock, transcript, said } = transcriptAt();

    transcript.heard('me', 'Một.');
    clock.ms += 2501;
    transcript.heard('me', 'Hai.');

    expect(said().map(([, original]) => original)).toEqual(['Một.', 'Hai.']);
  });

  it('gives the end of a translation to the line it belongs to', () => {
    const { clock, transcript, said } = transcriptAt();
    transcript.heard('me', 'Giá tăng');
    transcript.translated('me', 'The price');
    transcript.heard('them', 'Wait.');
    transcript.heard('me', 'Năm phần trăm.');

    transcript.translated('me', ' is up.');
    transcript.translated('me', 'Five percent.');

    expect(said()[0]).toEqual(['me', 'Giá tăng', 'The price is up.']);
    expect(said()[2]).toEqual(['me', 'Năm phần trăm.', 'Five percent.']);

    // One that never ends its sentence is left behind in time.
    transcript.heard('them', 'Ok.');
    transcript.translated('them', 'Được');
    transcript.heard('me', 'Vâng.');
    transcript.heard('them', 'Bye.');
    clock.ms += 2501;
    transcript.translated('them', 'Chào.');
    expect(said().at(-1)).toEqual(['them', 'Bye.', 'Chào.']);
  });

  it('leaves behind a line whose translation never ended, after a silence', () => {
    const { clock, transcript, said } = transcriptAt();
    transcript.heard('them', 'Well');
    transcript.translated('them', 'À');
    clock.ms += 9000;

    transcript.heard('them', 'Thanks.');
    transcript.translated('them', 'Cảm ơn.');

    expect(said()).toEqual([
      ['them', 'Well', 'À'],
      ['them', 'Thanks.', 'Cảm ơn.'],
    ]);
  });

  it('breaks a long talk at the end of a sentence', () => {
    const { transcript, said } = transcriptAt();

    transcript.heard('me', 'a'.repeat(241));
    transcript.heard('me', ' hết.');
    transcript.heard('me', ' Câu mới.');

    expect(said()).toHaveLength(2);
    expect(said()[1]?.[1]).toBe('Câu mới.');
  });

  it('breaks a talk without full stops too, in the end', () => {
    const { transcript, said } = transcriptAt();

    transcript.heard('me', 'a'.repeat(1001));
    transcript.heard('me', 'b');

    expect(said()).toHaveLength(2);
  });

  it('drops a translation of nothing heard, and tells of each change', () => {
    const { transcript, said } = transcriptAt();
    let changes = 0;
    const unsubscribe = transcript.subscribe(() => {
      changes += 1;
    });

    transcript.translated('them', 'Chào.');
    transcript.heard('me', 'Chào.');
    unsubscribe();
    transcript.heard('me', ' Anh.');

    expect(said()).toEqual([['me', 'Chào. Anh.', '']]);
    expect(changes).toBe(1);
  });
});
