import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { LearnerItemView } from '@open-lang/shared';
import { useState } from 'react';
import { matchingPairs } from './quiz';

/** Ghép cặp: the Member pairs each phrase with what it means. */
export function Matching({
  items,
  random,
}: {
  readonly items: readonly LearnerItemView[];
  readonly random: () => number;
}) {
  // Drawn once, so loading the items again does not change the board.
  const [board] = useState(() => matchingPairs(items, random));
  const [chosen, setChosen] = useState<string | null>(null);
  const [matched, setMatched] = useState<ReadonlySet<string>>(new Set());
  const [isWrong, setIsWrong] = useState(false);

  function choose(meaning: string): void {
    if (chosen === null) return;
    const isRight = board.pairs.some(
      (pair) => pair.english === chosen && pair.meaning === meaning,
    );
    setIsWrong(!isRight);
    if (isRight) setMatched(new Set([...matched, chosen, meaning]));
    setChosen(null);
  }

  return (
    <Stack gap={4}>
      <HStack gap={4} align="start" wrap="wrap">
        <Stack gap={2}>
          {board.pairs.map(({ english }) => (
            <Button
              key={english}
              label={english}
              variant={chosen === english ? 'primary' : 'secondary'}
              aria-pressed={chosen === english}
              isDisabled={matched.has(english)}
              onClick={() => {
                setChosen(english);
              }}
            />
          ))}
        </Stack>
        <Stack gap={2}>
          {board.meanings.map((meaning) => (
            <Button
              key={meaning}
              label={meaning}
              variant="secondary"
              isDisabled={matched.has(meaning)}
              onClick={() => {
                choose(meaning);
              }}
            />
          ))}
        </Stack>
      </HStack>
      <div role="status">
        {isWrong && <Text as="p">Chưa khớp, thử lại.</Text>}
        {matched.size === board.pairs.length * 2 && (
          <Text as="p" weight="bold">
            Ghép đúng hết rồi!
          </Text>
        )}
      </div>
    </Stack>
  );
}
