import type { TopicWords, WordTopics } from '@open-lang/shared';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { PASSWORD, renderApp } from './app';
import { browserIsSignedInAs } from './auth-backend';
import { backend } from './backend';

const MORNING = 'topic-morning';

const TOPICS: WordTopics = {
  paths: [
    {
      slug: 'foundation',
      title: 'Nền tảng',
      stages: [
        {
          id: 'stage-1',
          title: 'Mỗi ngày',
          topics: [{ id: MORNING, title: 'Buổi sáng', wordCount: 4 }],
        },
        {
          id: 'stage-2',
          title: 'Ở nhà',
          topics: [{ id: 'topic-room', title: 'Căn phòng', wordCount: 9 }],
        },
      ],
    },
    {
      slug: 'work',
      title: 'Công việc',
      stages: [
        {
          id: 'stage-3',
          title: 'Phối hợp',
          topics: [{ id: 'topic-late', title: 'Báo trễ', wordCount: 7 }],
        },
      ],
    },
  ],
};

const WORDS: TopicWords['words'] = [
  {
    id: 'word-1',
    english: 'wake up',
    partOfSpeech: 'phrasal_verb',
    ipa: 'weɪk ʌp',
    meaning: 'thức dậy',
    example: { english: 'I wake up at six.', meaning: 'Tôi dậy lúc sáu giờ.' },
  },
  {
    id: 'word-2',
    english: 'breakfast',
    partOfSpeech: 'noun',
    meaning: 'bữa sáng',
  },
  { id: 'word-3', english: 'early', partOfSpeech: 'adverb', meaning: 'sớm' },
  { id: 'word-4', english: 'shower', partOfSpeech: 'noun', meaning: 'vòi sen' },
];

/** Opens the page of a Member, with these topics and the words of one. */
function openWords(
  address = '/words',
  { topics = TOPICS, words = WORDS } = {},
): void {
  browserIsSignedInAs('ada@example.test', PASSWORD);
  backend.use(
    http.get('/api/words/topics', () => HttpResponse.json(topics)),
    http.get('/api/words/topics/:id', ({ params }) =>
      params.id === MORNING
        ? HttpResponse.json({ title: 'Buổi sáng', words })
        : HttpResponse.json({ statusCode: 404 }, { status: 404 }),
    ),
  );
  renderApp(address);
}

describe('Kho từ', () => {
  it('starts with the path the Member follows, and shows another one', async () => {
    openWords();

    const paths = within(
      await screen.findByRole('group', { name: 'Lộ trình' }),
    );
    await expect
      .poll(() => screen.queryByRole('link', { name: 'Báo trễ' }))
      .not.toBeNull();
    expect(paths.getByRole('button', { name: 'Công việc' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(paths.getByRole('button', { name: 'Nền tảng' }));

    expect(screen.getByRole('link', { name: 'Buổi sáng' })).toBeVisible();
    expect(screen.getByText('4 từ')).toBeVisible();
    expect(screen.getByText('Căn phòng')).not.toBeVisible();
    await userEvent.click(screen.getByText('Ở nhà'));
    expect(screen.getByText('Căn phòng')).toBeVisible();
  });

  it('opens a topic, shows its words and quizzes them', async () => {
    openWords();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Nền tảng' }),
    );
    await userEvent.click(screen.getByRole('link', { name: 'Buổi sáng' }));

    const list = await screen.findByRole('list', { name: 'Các từ' });
    const [first, second] = within(list).getAllByRole('listitem');
    expect(first).toHaveTextContent('wake up /weɪk ʌp/ cụm động từ');
    expect(first).toHaveTextContent('I wake up at six.Tôi dậy lúc sáu giờ.');
    expect(second).toHaveTextContent('breakfast danh từbữa sáng');

    await userEvent.click(
      screen.getByRole('button', { name: 'Đố các từ này' }),
    );
    const asked = screen.getByTestId('quiz-prompt').textContent;
    const meaning = WORDS.find(({ english }) => english === asked)?.meaning;
    await userEvent.click(
      screen.getByRole('button', { name: meaning ?? 'missing' }),
    );
    expect(screen.getByText('Đúng rồi!')).toBeVisible();

    await userEvent.click(
      screen.getByRole('button', { name: 'Xem lại các từ' }),
    );
    expect(screen.getByRole('list', { name: 'Các từ' })).toBeVisible();
  });

  it('has no quiz for a topic with too few words', async () => {
    openWords(`/words/${MORNING}`, { words: WORDS.slice(0, 3) });

    await screen.findByRole('list', { name: 'Các từ' });

    expect(screen.queryByRole('button', { name: 'Đố các từ này' })).toBeNull();
  });

  it('says so when there are no words', async () => {
    openWords('/words', { topics: { paths: [] } });
    expect(await screen.findByText('Chưa có từ nào.')).toBeVisible();
  });

  it('says so when there is no such topic', async () => {
    openWords('/words/topic-gone');

    expect(await screen.findByText('Không có chủ đề này.')).toBeVisible();
    expect(screen.getByRole('link', { name: '‹ Kho từ' })).toBeVisible();
  });

  it.each(['/words', `/words/${MORNING}`])(
    'says so when %s cannot be loaded',
    async (address) => {
      openWords(address);
      backend.use(
        http.get('/api/words/*', () => new HttpResponse(null, { status: 500 })),
      );

      expect(
        await screen.findByText('Không tải được từ vựng. Hãy thử lại sau.'),
      ).toBeVisible();
    },
  );
});
