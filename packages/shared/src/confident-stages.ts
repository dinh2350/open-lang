/**
 * The stages of the path for people who can chat in English and want to do it
 * with confidence, and their topics in the order to learn them.
 */
export const CONFIDENT_STAGES = [
  {
    id: 1,
    title: 'Giữ cuộc trò chuyện',
    intro: 'Hỏi thêm, khen, nói cảm xúc, bàn về phim và nhạc.',
    support: 3,
    topics: [
      { id: 'keep-talking', title: 'Bắt chuyện, hỏi thêm' },
      { id: 'compliments', title: 'Khen và cảm ơn' },
      { id: 'feelings', title: 'Nói cảm xúc' },
      { id: 'movies-music', title: 'Phim và nhạc' },
    ],
  },
  {
    id: 2,
    title: 'Nói rõ ý mình',
    intro: 'Nêu ý kiến, đồng ý hay không, giới thiệu và phỏng đoán.',
    support: 3,
    topics: [
      { id: 'opinions', title: 'Nêu ý kiến' },
      { id: 'agreeing', title: 'Đồng ý, nói khác ý' },
      { id: 'recommending', title: 'Giới thiệu, gợi ý' },
      { id: 'guessing', title: 'Đoán, nói chưa chắc' },
    ],
  },
  {
    id: 3,
    title: 'Kể cho người khác nghe',
    intro: 'Kể chuyện, thuật lại lời người khác, báo tin và nhớ chuyện cũ.',
    support: 4,
    topics: [
      { id: 'storytelling', title: 'Kể chuyện đã xảy ra' },
      { id: 'passing-on', title: 'Kể lại lời người khác' },
      { id: 'big-news', title: 'Tin vui, tin buồn' },
      { id: 'then-and-now', title: 'Ngày xưa và bây giờ' },
    ],
  },
  {
    id: 4,
    title: 'Những chuyện khó nói',
    intro: 'Nhận lỗi, an ủi, từ chối khéo và nói điều mình tiếc.',
    support: 4,
    topics: [
      { id: 'owning-up', title: 'Nhận lỗi, giải thích' },
      { id: 'comforting', title: 'An ủi, chia buồn' },
      { id: 'setting-limits', title: 'Từ chối khéo, nói điều khó chịu' },
      { id: 'wishes-regrets', title: 'Ước gì, giá như' },
    ],
  },
] as const;

export type ConfidentTopicId =
  (typeof CONFIDENT_STAGES)[number]['topics'][number]['id'];
