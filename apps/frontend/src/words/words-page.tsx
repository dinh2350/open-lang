import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Link } from '@astryxdesign/core/Link';
import { Text } from '@astryxdesign/core/Text';
import type { TopicWords, WordTopics } from '@open-lang/shared';
import { useId, useState } from 'react';
import { useParams } from 'react-router';
import { EmptyPage } from '@/layout/empty-page';
import { Page } from '@/layout/page';
import { QuizIcon } from '@/icons';
import { useLearningPath } from '@/lessons/use-learning-path';
import { QUIZ_CHOICES } from '@/lessons/quiz';
import { QuizRun } from '@/lessons/quiz-page';
import { canSpeak, speak } from '@/speech/speak';
import { useTopicWords, useWordTopics } from './use-words';
import { WordLine } from './word-line';
import './words.css';

const LOADING = (
  <div role="status">
    <Text as="p" color="secondary">
      Đang tải từ vựng…
    </Text>
  </div>
);

const FAILED = (
  <Banner
    status="error"
    role="alert"
    title="Không tải được từ vựng. Hãy thử lại sau."
  />
);

/** Kho từ: the topics of each path, to read their words and be quizzed on them. */
export function WordsPage() {
  const topics = useWordTopics();
  return (
    <Page title="Kho từ" intro="Chọn một chủ đề để đọc các từ, rồi tự đố mình.">
      {topics.isPending && LOADING}
      {topics.error !== null && FAILED}
      {topics.data !== undefined &&
        (topics.data.paths.length === 0 ? (
          <EmptyPage
            icon={QuizIcon}
            title="Chưa có từ nào."
            action="Học một bài"
          />
        ) : (
          <Topics paths={topics.data.paths} />
        ))}
    </Page>
  );
}

/** The path chosen here, or the one the Member follows, or the first. */
function Topics({ paths }: { readonly paths: WordTopics['paths'] }) {
  const { path } = useLearningPath();
  const [chosen, setChosen] = useState<string>();
  const shown =
    paths.find(({ slug }) => slug === (chosen ?? path?.slug)) ?? paths[0];
  return (
    <>
      <HStack gap={2} wrap="wrap" role="group" aria-label="Lộ trình">
        {paths.map(({ slug, title }) => (
          <Button
            key={slug}
            label={title}
            aria-pressed={slug === shown.slug}
            variant={slug === shown.slug ? 'primary' : 'secondary'}
            onClick={() => {
              setChosen(slug);
            }}
          />
        ))}
      </HStack>
      <div className="word-stages" key={shown.slug}>
        {shown.stages.map(({ id, title, topics }, place) => (
          <details key={id} open={place === 0}>
            <summary>{title}</summary>
            <ul className="word-topics">
              {topics.map((topic) => (
                <li key={topic.id}>
                  <Link href={`/words/${topic.id}`}>{topic.title}</Link>
                  <span className="word-about">
                    {`${String(topic.wordCount)} từ`}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </>
  );
}

/** The words of one topic. */
export function TopicWordsPage() {
  const { topicId = '' } = useParams();
  const topic = useTopicWords(topicId);
  return (
    <Page
      title={topic.data?.title ?? 'Từ vựng'}
      back={{ href: '/words', label: 'Kho từ' }}
    >
      {topic.isPending && LOADING}
      {topic.error !== null && FAILED}
      {topic.data === null && (
        <Banner status="error" role="alert" title="Không có chủ đề này." />
      )}
      {topic.data && <Words words={topic.data.words} />}
    </Page>
  );
}

function Words({ words }: { readonly words: TopicWords['words'] }) {
  const [isQuiz, setIsQuiz] = useState(false);
  const listId = useId();
  const hasQuiz =
    new Set(words.map(({ meaning }) => meaning)).size >= QUIZ_CHOICES;
  if (isQuiz) {
    return (
      <>
        <HStack>
          <Button
            label="Xem lại các từ"
            onClick={() => {
              setIsQuiz(false);
            }}
          />
        </HStack>
        <QuizRun kind="vocabulary" items={words} />
      </>
    );
  }
  return (
    <>
      {hasQuiz && (
        <HStack>
          <Button
            label="Đố các từ này"
            variant="primary"
            onClick={() => {
              setIsQuiz(true);
            }}
          />
        </HStack>
      )}
      <ul className="card-grid word-cards" id={listId} aria-label="Các từ">
        {words.map((word) => (
          <li className="tile word-card" key={word.id}>
            <WordLine word={word} />
            {canSpeak() && (
              <Button
                label={`Nghe ${word.english}`}
                size="sm"
                variant="ghost"
                onClick={() => {
                  speak(word.english);
                }}
              >
                Nghe
              </Button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
