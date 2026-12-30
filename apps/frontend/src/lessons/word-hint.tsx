import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useEffect, useState } from 'react';
import {
  type WordsToHearAgain,
  wordsToHearAgain,
} from '@/speech/words-to-hear-again';

const FAILED =
  'Chưa gợi ý được cho câu này. Bạn vẫn nghe lại và so với giọng mẫu được.';

interface HintProps {
  readonly recording: Blob;
  readonly english: string;
  /** Says a word with the model voice. */
  readonly onHear: (word: string) => void;
}

/** The words of one recording to hear again. A failure can be tried again. */
export function WordHint(props: HintProps) {
  const [attempt, setAttempt] = useState(1);
  return (
    <Hint
      key={attempt}
      {...props}
      onRetry={() => {
        setAttempt(attempt + 1);
      }}
    />
  );
}

function Hint({
  recording,
  english,
  onHear,
  onRetry,
}: HintProps & { readonly onRetry: () => void }) {
  const [percent, setPercent] = useState<number | null>(null);
  const [result, setResult] = useState<WordsToHearAgain | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    let isHere = true;
    wordsToHearAgain(recording, english, (loaded) => {
      if (isHere) setPercent(loaded);
    })
      .then((found) => {
        if (isHere) setResult(found);
      })
      .catch((error: unknown) => {
        console.error('The recording could not be checked:', error);
        if (isHere) setHasFailed(true);
      });
    return () => {
      isHere = false;
    };
  }, [recording, english]);

  const words = result?.words ?? [];
  return (
    <Stack gap={2}>
      <div role="status">
        <Text as="p">{hasFailed ? FAILED : messageOf(result, percent)}</Text>
      </div>
      {words.length > 0 && (
        <HStack gap={2} wrap="wrap">
          {words.map((word) => (
            <Button
              key={word}
              label={word}
              size="sm"
              variant="secondary"
              onClick={() => {
                onHear(word);
              }}
            />
          ))}
        </HStack>
      )}
      {hasFailed && (
        <HStack>
          <Button
            label="Thử lại"
            size="sm"
            variant="secondary"
            onClick={onRetry}
          />
        </HStack>
      )}
    </Stack>
  );
}

/** Finding nothing is not praise: the scorer misses most mistakes. */
function messageOf(
  result: WordsToHearAgain | null,
  percent: number | null,
): string {
  if (result === null) {
    return percent === null || percent >= 100
      ? 'Đang chuẩn bị gợi ý…'
      : `Đang tải phần gợi ý: ${String(percent)}%`;
  }
  if (!result.isClear) {
    return 'Máy không nghe rõ câu này. Thử ghi lại, nói gần micro hơn nhé.';
  }
  return result.words.length > 0
    ? 'Nghe lại từ này nhé:'
    : 'Máy không có từ nào để gợi ý. Máy hay bỏ sót lỗi, nên bạn vẫn nghe lại và so với giọng mẫu nhé.';
}
