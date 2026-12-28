import { z } from 'zod';

/** The topics of the path, in the order it shows them. */
export const LESSON_TOPICS = [
  { id: 'meetings', title: 'Họp' },
  { id: 'work-chat', title: 'Nhắn tin công việc' },
  { id: 'small-talk', title: 'Trò chuyện' },
] as const;

/**
 * One lesson of the path: a goal, the sentences the tutor teaches in order and
 * the tasks the Member tries with them.
 */
export const lessonSchema = z.object({
  id: z.string().min(1),
  topic: z.enum(['meetings', 'work-chat', 'small-talk']),
  title: z.string().min(1),
  goal: z.string().min(1),
  sentences: z
    .array(z.object({ english: z.string().min(1), meaning: z.string().min(1) }))
    .min(3)
    .max(6),
  tasks: z.array(z.string().min(1)).min(2).max(3),
});

export type Lesson = z.infer<typeof lessonSchema>;

/**
 * The catalog. It is part of the app, not data: changing a lesson is a change
 * to review, and the Agent reads only what is here, never words a client sends.
 */
export const LESSONS: readonly Lesson[] = [
  {
    id: 'meetings-progress',
    topic: 'meetings',
    title: 'Báo tiến độ',
    goal: 'Nói được việc đã xong, đang làm và đang vướng.',
    sentences: [
      {
        english: 'I finished the login page yesterday.',
        meaning: 'Hôm qua mình làm xong trang đăng nhập.',
      },
      {
        english: "I'm working on the payment screen today.",
        meaning: 'Hôm nay mình đang làm màn hình thanh toán.',
      },
      {
        english: "I'm blocked by a missing API key.",
        meaning: 'Mình đang bị vướng vì thiếu khoá API.',
      },
      {
        english: 'I should be done by Friday.',
        meaning: 'Chắc thứ Sáu mình xong.',
      },
    ],
    tasks: [
      'Kể một việc bạn đã xong hôm qua',
      'Nói một việc đang làm hôm nay',
      'Nói bạn đang vướng gì',
    ],
  },
  {
    id: 'meetings-clarify',
    topic: 'meetings',
    title: 'Hỏi lại cho rõ',
    goal: 'Xin nhắc lại và xác nhận mình hiểu đúng.',
    sentences: [
      {
        english: 'Sorry, could you say that again?',
        meaning: 'Xin lỗi, bạn nói lại được không?',
      },
      {
        english: 'Do you mean we need to change the design?',
        meaning: 'Ý bạn là mình cần đổi thiết kế?',
      },
      {
        english: 'Just to make sure I understand, the deadline is Monday?',
        meaning: 'Để mình chắc là hiểu đúng, hạn là thứ Hai?',
      },
      {
        english: 'Could you give me an example?',
        meaning: 'Bạn cho mình một ví dụ được không?',
      },
    ],
    tasks: ['Xin người khác nói lại', 'Nhắc lại ý chính để xác nhận'],
  },
  {
    id: 'meetings-opinion',
    topic: 'meetings',
    title: 'Nêu ý kiến',
    goal: 'Đưa ý kiến và không đồng ý một cách lịch sự.',
    sentences: [
      {
        english: 'I think we should test it first.',
        meaning: 'Mình nghĩ nên kiểm thử trước.',
      },
      {
        english: 'I see your point, but it might take too long.',
        meaning: 'Mình hiểu ý bạn, nhưng có thể mất quá nhiều thời gian.',
      },
      {
        english: 'How about we try a smaller version?',
        meaning: 'Hay là mình thử một bản nhỏ hơn?',
      },
      { english: 'That works for me.', meaning: 'Vậy ổn với mình.' },
    ],
    tasks: ['Đưa một đề xuất', 'Không đồng ý mà vẫn lịch sự'],
  },
  {
    id: 'meetings-deadline',
    topic: 'meetings',
    title: 'Bàn về hạn chót',
    goal: 'Xin lùi hạn và nói rõ lý do.',
    sentences: [
      {
        english: 'Could we move the deadline to next week?',
        meaning: 'Mình lùi hạn sang tuần sau được không?',
      },
      {
        english: 'We need two more days to fix the bugs.',
        meaning: 'Bọn mình cần thêm hai ngày để sửa lỗi.',
      },
      {
        english: "I can't promise that, but I'll try.",
        meaning: 'Mình không hứa được, nhưng sẽ cố.',
      },
      {
        english: 'What is the most urgent part?',
        meaning: 'Phần nào gấp nhất?',
      },
    ],
    tasks: ['Xin thêm thời gian và nêu lý do', 'Hỏi phần nào cần làm trước'],
  },
  {
    id: 'chat-ask-help',
    topic: 'work-chat',
    title: 'Nhờ giúp',
    goal: 'Nhắn tin nhờ đồng nghiệp mà không làm phiền quá.',
    sentences: [
      {
        english: 'Do you have a minute to help me?',
        meaning: 'Bạn rảnh một phút giúp mình không?',
      },
      {
        english: "I've tried restarting it, but it still fails.",
        meaning: 'Mình đã thử khởi động lại mà vẫn lỗi.',
      },
      {
        english: 'Could you take a look when you have time?',
        meaning: 'Khi nào rảnh bạn xem giúp mình nhé?',
      },
      {
        english: 'Thanks, that fixed it!',
        meaning: 'Cảm ơn, vậy là hết lỗi rồi!',
      },
    ],
    tasks: ['Mô tả vấn đề và điều đã thử', 'Cảm ơn sau khi được giúp'],
  },
  {
    id: 'chat-update',
    topic: 'work-chat',
    title: 'Báo tin ngắn',
    goal: 'Gửi một cập nhật ngắn, rõ ràng.',
    sentences: [
      {
        english: 'Quick update: the build is green now.',
        meaning: 'Cập nhật nhanh: bản build đã qua.',
      },
      {
        english: "I'll share the report this afternoon.",
        meaning: 'Chiều nay mình gửi báo cáo.',
      },
      {
        english: 'Just a heads-up, the server will restart at five.',
        meaning: 'Báo trước nhé, máy chủ khởi động lại lúc năm giờ.',
      },
      {
        english: 'Let me know if you have any questions.',
        meaning: 'Có gì thắc mắc bạn cứ hỏi.',
      },
    ],
    tasks: ['Báo một tin trong một câu', 'Báo trước một việc sắp xảy ra'],
  },
  {
    id: 'chat-meeting-invite',
    topic: 'work-chat',
    title: 'Hẹn gặp',
    goal: 'Đề nghị giờ họp và đổi giờ.',
    sentences: [
      {
        english: 'Are you free at two tomorrow?',
        meaning: 'Hai giờ mai bạn rảnh không?',
      },
      {
        english: 'Can we reschedule to Thursday?',
        meaning: 'Mình dời sang thứ Năm được không?',
      },
      {
        english: "I'll send you an invite.",
        meaning: 'Mình sẽ gửi lời mời cho bạn.',
      },
      {
        english: "Sorry, I'm running a few minutes late.",
        meaning: 'Xin lỗi, mình đến trễ vài phút.',
      },
    ],
    tasks: ['Đề nghị một giờ họp', 'Xin dời lịch'],
  },
  {
    id: 'chat-follow-up',
    topic: 'work-chat',
    title: 'Nhắc lại việc',
    goal: 'Hỏi lại một việc chưa được trả lời.',
    sentences: [
      {
        english: 'I just wanted to follow up on my last message.',
        meaning: 'Mình nhắn lại về tin trước nhé.',
      },
      {
        english: 'Did you get a chance to review it?',
        meaning: 'Bạn xem qua chưa?',
      },
      {
        english: 'No rush, but I need it by Friday.',
        meaning: 'Không gấp, nhưng mình cần trước thứ Sáu.',
      },
      {
        english: 'Thanks for getting back to me.',
        meaning: 'Cảm ơn bạn đã phản hồi.',
      },
    ],
    tasks: ['Nhắc một việc còn chờ', 'Nói rõ khi nào bạn cần'],
  },
  {
    id: 'talk-weekend',
    topic: 'small-talk',
    title: 'Cuối tuần',
    goal: 'Hỏi và kể về cuối tuần.',
    sentences: [
      {
        english: 'How was your weekend?',
        meaning: 'Cuối tuần của bạn thế nào?',
      },
      {
        english: 'I mostly stayed home and rested.',
        meaning: 'Mình chủ yếu ở nhà nghỉ.',
      },
      {
        english: 'I went to a new coffee shop.',
        meaning: 'Mình đi một quán cà phê mới.',
      },
      {
        english: 'Do you have any plans for next weekend?',
        meaning: 'Cuối tuần tới bạn có kế hoạch gì không?',
      },
    ],
    tasks: ['Kể một việc bạn làm cuối tuần', 'Hỏi lại người kia'],
  },
  {
    id: 'talk-lunch',
    topic: 'small-talk',
    title: 'Ăn trưa',
    goal: 'Rủ đi ăn và nói về món ăn.',
    sentences: [
      {
        english: 'Do you want to grab lunch?',
        meaning: 'Bạn đi ăn trưa không?',
      },
      {
        english: 'There is a good noodle place nearby.',
        meaning: 'Gần đây có quán bún ngon lắm.',
      },
      {
        english: "I'm trying to eat less rice.",
        meaning: 'Mình đang cố ăn ít cơm.',
      },
      { english: "It's my treat today.", meaning: 'Hôm nay mình mời.' },
    ],
    tasks: ['Rủ đồng nghiệp đi ăn', 'Giới thiệu một quán'],
  },
  {
    id: 'talk-new-colleague',
    topic: 'small-talk',
    title: 'Đồng nghiệp mới',
    goal: 'Chào hỏi và giới thiệu công việc.',
    sentences: [
      {
        english: "Nice to meet you. I'm on the mobile team.",
        meaning: 'Rất vui được gặp. Mình ở nhóm mobile.',
      },
      {
        english: 'How long have you been here?',
        meaning: 'Bạn làm ở đây bao lâu rồi?',
      },
      {
        english: "I've worked here for two years.",
        meaning: 'Mình làm ở đây được hai năm.',
      },
      {
        english: 'Let me know if you need anything.',
        meaning: 'Cần gì cứ nói với mình nhé.',
      },
    ],
    tasks: ['Giới thiệu bạn làm gì', 'Hỏi người mới một câu'],
  },
  {
    id: 'talk-leave',
    topic: 'small-talk',
    title: 'Nghỉ phép',
    goal: 'Nói về kỳ nghỉ sắp tới.',
    sentences: [
      {
        english: "I'm taking a few days off next week.",
        meaning: 'Tuần sau mình nghỉ vài ngày.',
      },
      {
        english: "We're going to Da Nang with my family.",
        meaning: 'Gia đình mình đi Đà Nẵng.',
      },
      {
        english: 'Who can cover for me while I am away?',
        meaning: 'Ai làm thay mình khi mình vắng?',
      },
      { english: 'Have a great trip!', meaning: 'Đi chơi vui nhé!' },
    ],
    tasks: ['Nói bạn nghỉ khi nào', 'Nhờ người làm thay'],
  },
];

/** What the id of the test of a topic starts with. */
const TOPIC_TEST_PREFIX = 'test-';

/**
 * The test that ends each topic, by voice. It is started like a lesson and
 * holds every sentence of the topic, so it is longer than one.
 */
export const TOPIC_TESTS: readonly Lesson[] = LESSON_TOPICS.map((topic) => ({
  id: `${TOPIC_TEST_PREFIX}${topic.id}`,
  topic: topic.id,
  title: `Kiểm tra: ${topic.title}`,
  goal: 'Nói lại được các câu của chủ đề mà không được nhắc trước.',
  sentences: LESSONS.filter((lesson) => lesson.topic === topic.id).flatMap(
    ({ sentences }) => sentences,
  ),
  tasks: [
    'Nói bằng tiếng Anh mỗi tình huống gia sư đưa ra',
    'Nghe gia sư tóm tắt câu nào cần ôn lại',
  ],
}));

/** Whether this lesson is the test of a topic. */
export function isTopicTest({ id }: Lesson): boolean {
  return id.startsWith(TOPIC_TEST_PREFIX);
}

/** The lesson or topic test with this id, if the catalog has one. */
export function lessonById(id: string | undefined): Lesson | undefined {
  return [...LESSONS, ...TOPIC_TESTS].find((lesson) => lesson.id === id);
}
