import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { HeardWord, PathOutline, Sentence } from '@open-lang/shared';
import { Fragment, type SyntheticEvent, useEffect, useState } from 'react';
import { Page } from '@/layout/page';
import { canSpeak, speak } from '@/speech/speak';
import { checkDictation, dictationOf } from './dictation';
import { IN_PREPARATION, LoadingState } from './loading-state';
import { random } from './random';
import { SayItBack } from './say-it-back';
import { useStageSentences } from './use-catalog';
import { useLearningPath } from './use-learning-path';
import { type NextLesson, useNextLesson } from './use-next-lesson';
import './dictation-page.css';

/** How fast Nghe chậm reads, where 1 is normal. */
const SLOW = 0.7;

/** The stage of the next lesson, or the first when there is none. */
function stageOf(
  path: PathOutline | undefined,
  next: NextLesson | undefined,
): string | undefined {
  const stages = path?.stages ?? [];
  const isHere = ({ topics }: PathOutline['stages'][number]) =>
    next !== 'all-done' &&
    topics.some(({ lessons }) => lessons.some(({ id }) => id === next?.id));
  return (stages.find(isHere) ?? stages.at(0))?.id;
}

/**
 * Nghe và chép lại: the browser reads sentences of the stage the Member is
 * learning, and they write down what they hear. Nothing of it is kept.
 */
export function DictationPage() {
  const chosen = useLearningPath();
  const { next, isLoading } = useNextLesson(chosen);
  const sentences = useStageSentences(
    isLoading ? undefined : stageOf(chosen.path, next),
  );
  return (
    <Page
      title="Nghe và chép lại"
      intro="Nghe một câu, gõ lại điều bạn nghe được, rồi xem mình sót từ nào. Muốn nói lại thay vì gõ? Vào một buổi học và bảo gia sư: “Mình muốn tập nghe.”"
      width="narrow"
    >
      <LoadingState
        isLoading={isLoading || sentences.isLoading}
        hasFailed={chosen.hasFailed || sentences.isError}
        retry={() => {
          chosen.retry();
          if (sentences.isError) void sentences.refetch();
        }}
      />
      {sentences.data !== undefined && <Dictation sentences={sentences.data} />}
      {!isLoading && !chosen.hasFailed && chosen.path === undefined && (
        <Text as="p">{IN_PREPARATION}</Text>
      )}
    </Page>
  );
}

function Dictation({ sentences }: { readonly sentences: readonly Sentence[] }) {
  // A new number is a new dictation, with other sentences.
  const [run, setRun] = useState(1);
  if (!canSpeak()) {
    return (
      <Banner
        status="warning"
        role="alert"
        title="Trình duyệt này không đọc được tiếng Anh. Hãy mở trang bằng Chrome hoặc Safari."
      />
    );
  }
  if (dictationOf(sentences, random).length === 0) {
    return <Text as="p">{IN_PREPARATION}</Text>;
  }
  return (
    <DictationRun
      key={run}
      draw={() => dictationOf(sentences, random)}
      onAgain={() => {
        setRun(run + 1);
      }}
    />
  );
}

/** One pass through the sentences, the missed ones again, then the score. */
function DictationRun({
  draw,
  onAgain,
}: {
  readonly draw: () => Sentence[];
  readonly onAgain: () => void;
}) {
  // Drawn once, so loading the path again does not change the sentences.
  const [sentences] = useState(draw);
  const [missed, setMissed] = useState<readonly Sentence[]>([]);
  const [index, setIndex] = useState(0);

  // Chrome loads its voices the first time they are asked for.
  useEffect(() => {
    speechSynthesis.getVoices();
    return () => {
      speechSynthesis.cancel();
    };
  }, []);

  const isAgain = index >= sentences.length;
  const all = [...sentences, ...missed];
  if (index >= all.length) {
    return (
      <Stack gap={4} align="start" className="panel">
        <Text as="p" size="lg">
          {`Bạn nghe đúng ${String(sentences.length - missed.length)}/${String(sentences.length)} câu ngay lần đầu.`}
        </Text>
        <Button
          label={`Nghe ${String(sentences.length)} câu khác`}
          onClick={onAgain}
        />
      </Stack>
    );
  }
  const sentence = all[index];
  return (
    <Stack gap={4} className="panel">
      <Text as="p" color="secondary">
        {isAgain
          ? 'Nghe lại câu bạn sót'
          : `Câu ${String(index + 1)}/${String(sentences.length)}`}
      </Text>
      <Exercise
        key={index}
        sentence={sentence}
        turn={index}
        isLast={index + 1 === all.length}
        onMissed={() => {
          if (!isAgain) setMissed([...missed, sentence]);
        }}
        onNext={() => {
          setIndex(index + 1);
        }}
      />
    </Stack>
  );
}

/** One sentence to hear and write down, then what was missed of it. */
function Exercise({
  sentence: { english, meaning },
  turn,
  isLast,
  onMissed,
  onNext,
}: {
  readonly sentence: Sentence;
  /** Which sentence it is, for the voice that reads it. */
  readonly turn: number;
  readonly isLast: boolean;
  readonly onMissed: () => void;
  readonly onNext: () => void;
}) {
  const [typed, setTyped] = useState('');
  const [words, setWords] = useState<readonly HeardWord[] | null>(null);

  function check(event: SyntheticEvent): void {
    event.preventDefault();
    if (words !== null) return;
    const checked = checkDictation(english, typed);
    setWords(checked);
    if (checked.some(({ isHeard }) => !isHeard)) onMissed();
  }

  return (
    <Stack gap={4}>
      <HStack gap={2} wrap="wrap">
        <Button
          label="Nghe"
          variant={words === null ? 'primary' : 'secondary'}
          onClick={() => {
            speak(english, { turn });
          }}
        />
        <Button
          label="Nghe chậm"
          variant="secondary"
          onClick={() => {
            speak(english, { turn, rate: SLOW });
          }}
        />
      </HStack>
      <form onSubmit={check}>
        <Stack gap={3} align="start">
          <TextInput
            label="Bạn nghe được gì?"
            width="100%"
            value={typed}
            onChange={setTyped}
            isDisabled={words !== null}
            // Its help would give the answer away.
            autoComplete="off"
            hasSpellCheck={false}
          />
          {words === null && (
            <Button label="Kiểm tra" type="submit" variant="secondary" />
          )}
        </Stack>
      </form>
      <div role="status">
        {words !== null && <Answer words={words} meaning={meaning} />}
      </div>
      {words !== null && <SayItBack english={english} turn={turn} />}
      {words !== null && (
        <HStack>
          <Button
            label={isLast ? 'Xem kết quả' : 'Câu tiếp'}
            variant="primary"
            onClick={onNext}
          />
        </HStack>
      )}
    </Stack>
  );
}

/** The sentence with the words that were missed marked, and what it means. */
function Answer({
  words,
  meaning,
}: {
  readonly words: readonly HeardWord[];
  readonly meaning: string;
}) {
  const missed = words.filter(({ isHeard }) => !isHeard).length;
  return (
    <Stack gap={2} className="tile">
      <Text as="p" weight="bold">
        {missed === 0
          ? 'Bạn nghe đúng hết!'
          : `Bạn nghe sót ${String(missed)} từ.`}
      </Text>
      <Text as="p" size="lg">
        <span
          lang="en"
          data-testid="dictation-answer"
          className="dictation-answer"
        >
          {words.map(({ word, isHeard }, place) => (
            // The words of one sentence never change places.
            <Fragment key={`${word}-${String(place)}`}>
              {place > 0 && ' '}
              {isHeard ? word : <mark>{word}</mark>}
            </Fragment>
          ))}
        </span>
      </Text>
      <Text as="p" color="secondary">
        {meaning}
      </Text>
    </Stack>
  );
}
