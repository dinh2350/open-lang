import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import type { AdminWord } from '@open-lang/shared';
import { useId, useState } from 'react';
import { WordLine } from '@/words/word-line';
import { removeWord } from './content-api';
import { failureText, useContentChange } from './use-content';
import { WordForm } from './word-form';

/** The words of a topic, to add, change and take out. */
export function TopicWords({
  topicId,
  words,
}: {
  readonly topicId: string;
  readonly words: readonly AdminWord[];
}) {
  const headingId = useId();
  /** The word that is written: one that is there, or a new one. */
  const [written, setWritten] = useState<AdminWord | 'new' | null>(null);
  const [asked, setAsked] = useState<AdminWord | null>(null);
  const remove = useContentChange((authorizedFetch, { id }: AdminWord) =>
    removeWord(authorizedFetch, topicId, id),
  );
  return (
    <section aria-labelledby={headingId} className="topic-words">
      <HStack gap={2} align="center" wrap="wrap">
        <Heading level={3} id={headingId}>
          Từ vựng
        </Heading>
        <Text as="p" color="secondary">
          {words.length === 0
            ? 'Chủ đề này chưa có từ nào.'
            : `${String(words.length)} từ`}
        </Text>
      </HStack>
      {remove.error !== null && (
        <Text as="p" role="alert" className="part-error">
          {failureText(remove.error, { 404: 'Mục này không còn nữa.' })}
        </Text>
      )}
      {words.length > 0 && (
        <ul className="card-grid word-cards" aria-labelledby={headingId}>
          {words.map((word) => (
            <li className="tile" key={word.id}>
              <WordLine word={word} />
              <HStack gap={2} align="center" wrap="wrap">
                <Button
                  label={`Sửa từ ${word.english}`}
                  size="sm"
                  onClick={() => {
                    setWritten(word);
                  }}
                >
                  Sửa
                </Button>
                <Button
                  label={`Bỏ từ ${word.english}`}
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setAsked(word);
                  }}
                >
                  Bỏ
                </Button>
                {word.topicCount > 1 && (
                  <Badge label={`${String(word.topicCount)} chủ đề`} />
                )}
                {!word.isReviewed && <Badge label="Chưa duyệt" />}
              </HStack>
            </li>
          ))}
        </ul>
      )}
      <HStack>
        <Button
          label="Thêm từ"
          onClick={() => {
            setWritten('new');
          }}
        />
      </HStack>
      {written !== null && (
        <WordForm
          topicId={topicId}
          word={written === 'new' ? undefined : written}
          onClose={() => {
            setWritten(null);
          }}
        />
      )}
      {asked !== null && (
        <AlertDialog
          isOpen
          onOpenChange={() => {
            setAsked(null);
          }}
          title={`Bỏ “${asked.english}” khỏi chủ đề này?`}
          description={
            asked.topicCount > 1
              ? 'Các chủ đề khác vẫn giữ từ này.'
              : 'Không chủ đề nào khác có từ này nên nó sẽ bị xoá hẳn.'
          }
          cancelLabel="Thôi"
          actionLabel="Bỏ từ"
          actionVariant="destructive"
          isActionLoading={remove.isPending}
          onAction={() => {
            remove.mutate(asked, {
              onSettled: () => {
                setAsked(null);
              },
            });
          }}
        />
      )}
    </section>
  );
}
