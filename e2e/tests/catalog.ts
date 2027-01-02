import type { ImportFile, LessonDraft, PartOfSpeech } from '@open-lang/shared';

type LessonOfFile =
  ImportFile['stages'][number]['topics'][number]['lessons'][number];

/** A lesson of these sentences, each "English | nghĩa". */
function lesson(
  key: string,
  title: string,
  tasks: LessonDraft['tasks'],
  sentences: readonly string[],
  role?: LessonDraft['role'],
): LessonOfFile {
  return {
    key,
    kind: role === undefined ? 'lesson' : 'role_play',
    title,
    goal: `Nói được chuyện của bài ${title}.`,
    sentences: sentences.map((line) => {
      const [english, meaning] = line.split(' | ');
      return { english, meaning };
    }),
    tasks,
    ...(role && { role }),
  };
}

type WordOfFile =
  ImportFile['stages'][number]['topics'][number]['words'][number];

/** A word as "English | IPA | nghĩa | example | nghĩa". */
function word(partOfSpeech: PartOfSpeech, line: string): WordOfFile {
  const [english, ipa, meaning, shown, shownMeaning] = line.split(' | ');
  return {
    key: english.replaceAll(' ', '-'),
    english,
    partOfSpeech,
    ipa,
    meaning,
    example: { english: shown, meaning: shownMeaning },
  };
}

/** The words of "Nhắn tin". */
export const MESSAGE_WORDS: readonly WordOfFile[] = [
  word(
    'noun',
    'message | ˈmɛsɪdʒ | tin nhắn | I got your message. | Mình nhận được tin nhắn của bạn rồi.',
  ),
  word(
    'noun',
    'attachment | əˈtætʃmənt | file đính kèm | The attachment is too big. | File đính kèm nặng quá.',
  ),
  word(
    'verb',
    'reply | rɪˈplaɪ | trả lời | Please reply by noon. | Bạn trả lời trước trưa nhé.',
  ),
  word(
    'adjective',
    'urgent | ˈɜrdʒənt | gấp | Is it urgent? | Việc này gấp không?',
  ),
  word(
    'phrasal_verb',
    'get back to | ɡɛt bæk tu | trả lời lại sau | I will get back to you soon. | Lát nữa mình trả lời bạn.',
  ),
];

const TASKS = ['Nói các câu của bài', 'Hỏi lại gia sư một câu'];

/** Every sentence of the two lessons of "Chào hỏi, giới thiệu". */
const FIRST_MEETING = [
  "Hi there! I'm Anna. | Chào bạn! Mình là Anna.",
  'Nice to meet you! | Rất vui được gặp bạn!',
  'Where are you from? | Bạn từ đâu tới?',
  'Is this seat free? | Chỗ này có ai ngồi chưa?',
];
const FIRST_DAY = [
  'Today is my first day. | Hôm nay là ngày đầu của mình.',
  'Who should I talk to? | Mình nên gặp ai?',
  'Can you show me around? | Bạn dẫn mình đi một vòng được không?',
  'My desk is over there. | Bàn của mình ở đằng kia.',
];

const english = (lines: readonly string[]) =>
  lines.map((line) => line.split(' | ')[0]);

/** What the test of the first topic asks for. */
export const GREETINGS_SENTENCES = [
  ...english(FIRST_MEETING),
  ...english(FIRST_DAY),
];

/**
 * The lessons the end-to-end tests learn with. They are written for the tests
 * alone: the real ones are in no file of the repository.
 */
export const IMPORT_FILES: readonly ImportFile[] = [
  {
    path: {
      slug: 'foundation',
      title: 'Nền tảng',
      audience: 'Người học lại từ đầu',
      kind: 'main',
    },
    stages: [
      {
        key: 'first-words',
        title: 'Những câu đầu tiên',
        intro: 'Chào hỏi và nói về mình.',
        support: 1,
        topics: [
          {
            key: 'neighbours',
            title: 'Làm quen',
            words: [],
            lessons: [
              lesson('neighbours-a', 'Chào hàng xóm', TASKS, [
                'Hello, I live next door. | Chào bạn, mình ở nhà bên.',
                'Do you live here too? | Bạn cũng ở đây à?',
                'It is a quiet street. | Phố này yên tĩnh.',
                'See you later, then. | Vậy gặp bạn sau nhé.',
              ]),
            ],
          },
        ],
      },
      {
        key: 'every-day',
        title: 'Chuyện hằng ngày',
        intro: 'Kể về một ngày của mình.',
        support: 2,
        topics: [
          {
            key: 'habits',
            title: 'Thói quen',
            words: [],
            lessons: [
              lesson(
                'habits-a',
                'Buổi sáng',
                ['Nói bạn dậy lúc mấy giờ', 'Hỏi gia sư ăn sáng chưa'],
                [
                  'I get up at six. | Mình dậy lúc sáu giờ.',
                  'I make my own breakfast. | Mình tự làm bữa sáng.',
                  'Then I walk to work. | Rồi mình đi bộ đi làm.',
                  'What about your mornings? | Buổi sáng của bạn thì sao?',
                ],
              ),
            ],
          },
        ],
      },
      {
        key: 'chatting',
        title: 'Kể và hỏi',
        intro: 'Giữ cho câu chuyện tiếp tục.',
        support: 3,
        topics: [
          {
            key: 'small-talk',
            title: 'Trò chuyện',
            words: [],
            lessons: [
              lesson('small-talk-a', 'Hỏi thêm một câu', TASKS, [
                'What happened after that? | Sau đó thì sao?',
                'That sounds like fun. | Nghe vui đấy.',
                'How did you find out? | Sao bạn biết được?',
                'Tell me more about it. | Kể thêm cho mình nghe đi.',
              ]),
            ],
          },
        ],
      },
    ],
  },
  {
    path: {
      slug: 'work',
      title: 'Công việc',
      audience: 'Người dùng tiếng Anh ở chỗ làm',
      kind: 'main',
    },
    stages: [
      {
        key: 'first-day',
        title: 'Ngày đầu',
        intro: 'Làm quen với chỗ làm.',
        support: 1,
        topics: [
          {
            key: 'greetings',
            title: 'Chào hỏi, giới thiệu',
            words: [],
            lessons: [
              lesson('greetings-a', 'Gặp lần đầu', TASKS, FIRST_MEETING),
              lesson('greetings-b', 'Ngày đầu đi làm', TASKS, FIRST_DAY),
              lesson(
                'greetings-r',
                'Nhập vai: Cà phê với người mới',
                TASKS,
                [...FIRST_MEETING, ...FIRST_DAY],
                {
                  character: 'a friendly new colleague',
                  scene: 'The two of you are having coffee before work.',
                },
              ),
            ],
          },
          {
            key: 'my-work',
            title: 'Việc của mình',
            words: [],
            lessons: [
              lesson('my-work-a', 'Hỏi về công việc', TASKS, [
                'What do you do here? | Ở đây bạn làm gì?',
                'I help our customers. | Mình hỗ trợ khách hàng.',
                'How long have you worked here? | Bạn làm ở đây bao lâu rồi?',
                'I like this team a lot. | Mình rất thích nhóm này.',
              ]),
            ],
          },
          {
            key: 'meetings',
            title: 'Họp',
            words: [],
            lessons: [
              lesson(
                'meetings-a',
                'Báo tiến độ',
                ['Nói bạn đã làm xong gì', 'Nói bạn đang vướng gì'],
                [
                  'I finished the login page yesterday. | Hôm qua mình xong trang đăng nhập.',
                  "I'm working on the payment screen today. | Hôm nay mình làm màn hình thanh toán.",
                  'I should be done by Friday. | Chắc thứ Sáu mình xong.',
                  "I'm stuck on one small thing. | Mình đang vướng một chỗ nhỏ.",
                ],
              ),
            ],
          },
        ],
      },
      {
        key: 'daily-work',
        title: 'Việc hằng ngày',
        intro: 'Nhắn tin, hỏi và trả lời.',
        support: 2,
        topics: [
          {
            key: 'messages',
            title: 'Nhắn tin',
            words: [...MESSAGE_WORDS],
            lessons: [
              lesson('messages-a', 'Nhắn hỏi nhanh', TASKS, [
                'Do you have a minute? | Bạn rảnh một phút không?',
                'Could you check this file? | Bạn xem giúp mình file này nhé?',
                'No rush, later is fine. | Không gấp, lát nữa cũng được.',
                'Thanks for the quick reply. | Cảm ơn bạn đã trả lời nhanh.',
              ]),
            ],
          },
        ],
      },
    ],
  },
  {
    path: {
      slug: 'grammar',
      title: 'Ngữ pháp',
      audience: 'Người cần ôn một điểm ngữ pháp',
      kind: 'extra',
    },
    stages: [
      {
        key: 'tenses',
        title: 'Thì',
        intro: 'Nói về lúc nào.',
        support: 2,
        topics: [
          {
            key: 'present',
            title: 'Hiện tại đơn',
            words: [],
            lessons: [
              lesson('present-a', 'Việc thường làm', TASKS, [
                'She opens the shop early. | Cô ấy mở cửa hàng sớm.',
                'We never eat at our desks. | Tụi mình không bao giờ ăn tại bàn.',
                'Does he work on Sundays? | Chủ nhật anh ấy có làm không?',
                'They walk home together. | Họ đi bộ về cùng nhau.',
              ]),
            ],
          },
        ],
      },
    ],
  },
];
