import type { LessonBrief } from '@open-lang/shared';

/** A lesson as the backend sends it. */
export const LESSON: LessonBrief = {
  kind: 'lesson',
  support: 1,
  title: 'Chào hỏi',
  goal: 'Chào và giới thiệu mình.',
  sentences: [
    { english: "Hi, I'm Lan.", meaning: 'Chào, tôi là Lan.' },
    { english: 'Nice to meet you.', meaning: 'Rất vui được gặp bạn.' },
    { english: 'I work in sales.', meaning: 'Tôi làm bán hàng.' },
    { english: 'What do you do?', meaning: 'Bạn làm nghề gì?' },
  ],
  tasks: ['Chào gia sư', 'Hỏi nghề của gia sư'],
};

/** One the User asked a model for: it is in no path. */
export const WRITTEN_LESSON: LessonBrief = { ...LESSON, support: undefined };

export const ROLE_PLAY: LessonBrief = {
  ...LESSON,
  kind: 'role_play',
  role: { character: 'a new colleague', scene: 'You meet at the lift.' },
};

/** The test of a topic with this many sentences. */
export const topicTest = (count: number): LessonBrief => ({
  ...LESSON,
  kind: 'test',
  sentences: Array.from({ length: count }, (_, index) => ({
    english: `Sentence ${String(index + 1)}.`,
    meaning: `Câu ${String(index + 1)}.`,
  })),
});
