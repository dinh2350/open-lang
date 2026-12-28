import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useState } from 'react';
import { QuizRun } from '@/lessons/quiz-page';
import { WORD_PACKS, type WordPack } from './word-packs';

/** Kho từ: common work words in packs, to read and to be quizzed on. */
export function WordsPage() {
  const [pack, setPack] = useState<WordPack | null>(null);
  return (
    <Stack
      as="main"
      gap={6}
      padding={6}
      paddingBlockStart={10}
      maxWidth="40rem"
      style={{ marginInline: 'auto' }}
    >
      <Heading level={1}>Kho từ</Heading>
      <HStack gap={2} wrap="wrap">
        {WORD_PACKS.map((option) => (
          <Button
            key={option.id}
            label={option.title}
            variant={pack?.id === option.id ? 'primary' : 'secondary'}
            onClick={() => {
              setPack(option);
            }}
          />
        ))}
      </HStack>
      {pack !== null && <Pack key={pack.id} pack={pack} />}
    </Stack>
  );
}

function Pack({ pack }: { readonly pack: WordPack }) {
  const [isQuiz, setIsQuiz] = useState(false);
  if (isQuiz) {
    return (
      <QuizRun
        kind="vocabulary"
        items={pack.words.map(([english, meaning]) => ({ english, meaning }))}
      />
    );
  }
  return (
    <Stack gap={4} align="start">
      <Button
        label="Đố gói này"
        onClick={() => {
          setIsQuiz(true);
        }}
      />
      <Stack as="ul" gap={2} aria-label={pack.title}>
        {pack.words.map(([english, meaning]) => (
          <Stack as="li" key={english}>
            <Text as="p">
              <span lang="en">{english}</span>
              {` · ${meaning}`}
            </Text>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}
