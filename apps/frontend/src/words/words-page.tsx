import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useState } from 'react';
import { Page } from '@/layout/page';
import { QuizRun } from '@/lessons/quiz-page';
import { WORD_PACKS, type WordPack } from './word-packs';

/** Kho từ: common work words in packs, to read and to be quizzed on. */
export function WordsPage() {
  const [pack, setPack] = useState<WordPack | null>(null);
  return (
    <Page title="Kho từ" intro="Chọn một gói để đọc các từ, rồi tự đố mình.">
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
    </Page>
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
        variant="primary"
        onClick={() => {
          setIsQuiz(true);
        }}
      />
      <ul
        className="card-grid"
        aria-label={pack.title}
        style={{ alignSelf: 'stretch' }}
      >
        {pack.words.map(([english, meaning]) => (
          <li className="tile" key={english}>
            <Text as="p">
              <span lang="en">{english}</span>
              {` · ${meaning}`}
            </Text>
          </li>
        ))}
      </ul>
    </Stack>
  );
}
