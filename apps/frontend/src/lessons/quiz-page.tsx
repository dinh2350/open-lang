import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { LearnerItemView } from '@open-lang/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { fetchLearnerItems } from '@/progress/progress-api';
import { Matching } from './matching';
import { buildQuiz, type Question, QUIZ_CHOICES } from './quiz';

type QuizKind = 'vocabulary' | 'listening' | 'matching';

/** A number from 0 to 1, for the order of questions and answers. */
function random(): number {
  const [value = 0] = crypto.getRandomValues(new Uint32Array(1));
  return value / 2 ** 32;
}

/** Reads the English aloud with the browser's own voice. */
function speak(english: string): void {
  const utterance = new SpeechSynthesisUtterance(english);
  utterance.lang = 'en-US';
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

/**
 * Quizzes on what the Member was taught, for when they cannot speak: choose
 * what an English phrase means, after reading it or after hearing it.
 */
export function QuizPage() {
  const { user, authorizedFetch } = useAuth();
  const items = useQuery({
    queryKey: ['learner-items', user?.id],
    queryFn: () => fetchLearnerItems(authorizedFetch),
    retry: false,
  });

  return (
    <Stack
      as="main"
      gap={6}
      padding={6}
      paddingBlockStart={10}
      maxWidth="40rem"
      style={{ marginInline: 'auto' }}
    >
      <Heading level={1}>Đố</Heading>
      {items.isPending && (
        <div role="status">
          <Text as="p" color="secondary">
            Đang tải…
          </Text>
        </div>
      )}
      {items.error !== null && (
        <Banner
          status="error"
          role="alert"
          title="Không tải được. Hãy thử lại sau."
        />
      )}
      {items.data !== undefined && <Quizzes items={items.data} />}
    </Stack>
  );
}

function Quizzes({ items }: { readonly items: readonly LearnerItemView[] }) {
  const [kind, setKind] = useState<QuizKind>('vocabulary');
  const meanings = new Set(items.map(({ meaning }) => meaning)).size;
  if (meanings < QUIZ_CHOICES) {
    return (
      <Text as="p">
        {`Cần ${String(QUIZ_CHOICES)} mục đã học để làm đố. Bạn còn thiếu ${String(QUIZ_CHOICES - meanings)} mục.`}
      </Text>
    );
  }
  const kinds: readonly { kind: QuizKind; label: string }[] = [
    { kind: 'vocabulary', label: 'Đố từ vựng' },
    ...('speechSynthesis' in globalThis
      ? [{ kind: 'listening' as const, label: 'Đố nghe' }]
      : []),
    { kind: 'matching', label: 'Ghép cặp' },
  ];
  return (
    <>
      <HStack gap={2} wrap="wrap">
        {kinds.map((option) => (
          <Button
            key={option.kind}
            label={option.label}
            variant={kind === option.kind ? 'primary' : 'secondary'}
            onClick={() => {
              setKind(option.kind);
            }}
          />
        ))}
      </HStack>
      {kind === 'matching' ? (
        <Matching items={items} random={random} />
      ) : (
        <QuizRun key={kind} kind={kind} items={items} />
      )}
    </>
  );
}

/** One pass through the questions, then the score. */
export function QuizRun({
  kind,
  items,
}: {
  readonly kind: QuizKind;
  readonly items: readonly Pick<LearnerItemView, 'english' | 'meaning'>[];
}) {
  // Built once, so loading the items again does not change the questions.
  const [quiz, setQuiz] = useState(() => buildQuiz(items, random));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const question = quiz[index];

  if (index >= quiz.length) {
    return (
      <Stack gap={4} align="start">
        <Text as="p" size="lg">
          {`Bạn đúng ${String(right)}/${String(quiz.length)} câu.`}
        </Text>
        <Button
          label="Làm lại"
          onClick={() => {
            setQuiz(buildQuiz(items, random));
            setIndex(0);
            setRight(0);
          }}
        />
      </Stack>
    );
  }
  return (
    <Stack gap={4}>
      <Text as="p" color="secondary">
        {`Câu ${String(index + 1)}/${String(quiz.length)}`}
      </Text>
      <Prompt kind={kind} question={question} isAnswered={picked !== null} />
      <Stack gap={2}>
        {question.choices.map((choice, place) => (
          <Button
            key={choice}
            label={choice}
            variant="secondary"
            isDisabled={picked !== null}
            onClick={() => {
              setPicked(place);
              if (place === question.answer) setRight(right + 1);
            }}
          />
        ))}
      </Stack>
      <div role="status">
        {picked !== null && (
          <Text as="p" weight="bold">
            {picked === question.answer
              ? 'Đúng rồi!'
              : `Chưa đúng. Đáp án: ${question.choices[question.answer] ?? ''}`}
          </Text>
        )}
      </div>
      {picked !== null && (
        <Button
          label={index + 1 < quiz.length ? 'Câu tiếp' : 'Xem kết quả'}
          onClick={() => {
            setIndex(index + 1);
            setPicked(null);
          }}
        />
      )}
    </Stack>
  );
}

/** What is asked: the English to read, or a button that says it. */
function Prompt({
  kind,
  question,
  isAnswered,
}: {
  readonly kind: QuizKind;
  readonly question: Question;
  readonly isAnswered: boolean;
}) {
  const english = (
    <Text as="p" size="lg" weight="bold">
      <span lang="en" data-testid="quiz-prompt">
        {question.prompt}
      </span>
    </Text>
  );
  if (kind === 'vocabulary') return english;
  return (
    <Stack gap={2} align="start">
      <Button
        label="Nghe"
        onClick={() => {
          speak(question.prompt);
        }}
      />
      {isAnswered && english}
    </Stack>
  );
}
