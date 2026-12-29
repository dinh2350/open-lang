/**
 * The stages of the path for people starting English again. `book` is where
 * "English for Everyone" (DK) treats the topic, for a User who has the book.
 */
export const BEGINNER_STAGES = [
  {
    id: 1,
    title: 'Những câu đầu tiên',
    intro: 'Chào hỏi, đánh vần tên, nói về đồ vật và gia đình.',
    support: 1,
    topics: [
      {
        id: 'greetings',
        title: 'Chào hỏi, giới thiệu',
        book: 'cấp 1, bài 1 và 3',
      },
      {
        id: 'spelling-numbers',
        title: 'Đánh vần tên, đọc số',
        book: 'cấp 1, bài 1 và 3',
      },
      { id: 'things', title: 'Đồ vật quanh mình', book: 'cấp 1, bài 7 và 8' },
      { id: 'family', title: 'Gia đình', book: 'cấp 1, bài 4–6' },
      { id: 'asking-again', title: 'Nghe không kịp, hỏi lại' },
    ],
  },
  {
    id: 2,
    title: 'Một ngày của mình',
    intro: 'Thói quen, nhà cửa, sở thích và việc mình biết làm.',
    support: 1,
    topics: [
      {
        id: 'daily-routine',
        title: 'Thói quen hằng ngày',
        book: 'cấp 1, bài 11–14; cấp 2, bài 2',
      },
      { id: 'home', title: 'Nhà cửa', book: 'cấp 1, bài 27–29' },
      { id: 'hobbies', title: 'Sở thích', book: 'cấp 1, bài 36–42' },
      { id: 'weather', title: 'Thời tiết', book: 'cấp 2, bài 12 và 13' },
      {
        id: 'abilities',
        title: 'Việc mình biết làm',
        book: 'cấp 1, bài 43–46',
      },
    ],
  },
  {
    id: 3,
    title: 'Ra ngoài',
    intro: 'Hỏi đường, mua sắm, gọi món, đi lại và đi khám.',
    support: 2,
    topics: [
      { id: 'directions', title: 'Hỏi đường', book: 'cấp 1, bài 20–23' },
      { id: 'shopping', title: 'Mua sắm', book: 'cấp 1, bài 31–34' },
      {
        id: 'eating-out',
        title: 'Ăn uống, gọi món',
        book: 'cấp 1, bài 30; cấp 2, bài 48',
      },
      { id: 'getting-around', title: 'Đi lại', book: 'cấp 2, bài 8 và 15' },
      { id: 'health', title: 'Sức khỏe', book: 'cấp 2, bài 10 và 11' },
    ],
  },
  {
    id: 4,
    title: 'Kể chuyện, lên kế hoạch',
    intro: 'Rủ bạn bè, kể chuyện đã qua và nói dự định.',
    support: 2,
    topics: [
      {
        id: 'invitations',
        title: 'Rủ rê, hẹn gặp',
        book: 'cấp 2, bài 34 và 35',
      },
      {
        id: 'past-stories',
        title: 'Kể chuyện đã qua',
        book: 'cấp 2, bài 22, 23 và 26',
      },
      {
        id: 'future-plans',
        title: 'Dự định',
        book: 'cấp 2, bài 36, 37 và 41',
      },
      { id: 'advice', title: 'Khuyên, gợi ý', book: 'cấp 2, bài 42 và 43' },
      {
        id: 'experiences',
        title: 'Đã từng làm gì',
        book: 'cấp 2, bài 46 và 47',
      },
    ],
  },
] as const;

export type BeginnerTopicId =
  (typeof BEGINNER_STAGES)[number]['topics'][number]['id'];
