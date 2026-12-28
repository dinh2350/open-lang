import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useId } from 'react';
import { matchedWords, wordsOf } from './matched-words';

/**
 * A sentence to read aloud, whose words light up in turn as the Member says
 * them. It compares the words the Agent transcribed, not how they sounded.
 */
export function SentenceCard({
  sentence,
  said,
  onClose,
}: {
  readonly sentence: string;
  /** What the Member has said since the card was opened. */
  readonly said: string;
  readonly onClose: () => void;
}) {
  const headingId = useId();
  const words = wordsOf(sentence);
  const matched = matchedWords(sentence, said);
  return (
    <Card>
      <Stack as="section" aria-labelledby={headingId} gap={2}>
        <Text as="p" type="label" id={headingId}>
          Đọc câu này
        </Text>
        <HStack gap={1} wrap="wrap">
          {words.map((word, place) => (
            <Text
              // The words of one sentence never change places.
              key={`${word}-${String(place)}`}
              size="lg"
              weight={place < matched ? 'bold' : 'normal'}
              color={place < matched ? 'accent' : 'secondary'}
            >
              <span data-said={place < matched}>{word}</span>
            </Text>
          ))}
        </HStack>
        <div role="status">
          {matched === words.length && <Text as="p">Đọc đủ câu rồi!</Text>}
        </div>
        <HStack justify="end">
          <Button
            label="Đóng thẻ"
            size="sm"
            variant="ghost"
            onClick={onClose}
          />
        </HStack>
      </Stack>
    </Card>
  );
}
