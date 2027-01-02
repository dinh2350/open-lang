import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Selector } from '@astryxdesign/core/Selector';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  type AdminWord,
  PART_OF_SPEECH_NAMES,
  type WordDraft,
  wordDraftSchema,
} from '@open-lang/shared';
import { type SyntheticEvent, useState } from 'react';
import { addWord, saveWord } from './content-api';
import { failureText, useContentChange } from './use-content';

const PARTS = Object.entries(PART_OF_SPEECH_NAMES).map(([value, label]) => ({
  value,
  label,
}));

/** The texts of the form, each under the place the schema names. */
const TEXTS = [
  { name: 'english', label: 'Tiếng Anh' },
  { name: 'meaning', label: 'Nghĩa' },
  { name: 'ipa', label: 'Phiên âm IPA, không có gạch chéo (không bắt buộc)' },
  { name: 'example.english', label: 'Câu ví dụ (không bắt buộc)' },
  { name: 'example.meaning', label: 'Nghĩa của câu ví dụ' },
] as const;

type Texts = Readonly<Record<(typeof TEXTS)[number]['name'], string>>;

const textsOf = (word: AdminWord | undefined): Texts => ({
  english: word?.english ?? '',
  meaning: word?.meaning ?? '',
  ipa: word?.ipa ?? '',
  'example.english': word?.example?.english ?? '',
  'example.meaning': word?.example?.meaning ?? '',
});

/** The word as it is written; what is left empty and need not be is left out. */
function readWord(texts: Texts, partOfSpeech: string) {
  const ipa = texts.ipa.trim();
  const example = {
    english: texts['example.english'],
    meaning: texts['example.meaning'],
  };
  const hasExample = `${example.english}${example.meaning}`.trim() !== '';
  return wordDraftSchema.safeParse({
    english: texts.english,
    partOfSpeech,
    meaning: texts.meaning,
    ...(ipa !== '' && { ipa }),
    ...(hasExample && { example }),
  });
}

/** The dialog that adds a word to a topic, or changes one. */
export function WordForm({
  topicId,
  word,
  onClose,
}: {
  readonly topicId: string;
  /** The word to change; none for a new one. */
  readonly word?: AdminWord;
  readonly onClose: () => void;
}) {
  const [texts, setTexts] = useState(() => textsOf(word));
  const [part, setPart] = useState<string>(word?.partOfSpeech ?? 'noun');
  const [isReviewed, setIsReviewed] = useState(word?.isReviewed ?? false);
  const [errors, setErrors] = useState<ReadonlyMap<string, string>>(new Map());
  const save = useContentChange((authorizedFetch, draft: WordDraft) =>
    word === undefined
      ? addWord(authorizedFetch, topicId, draft)
      : saveWord(authorizedFetch, word.id, { word: draft, isReviewed }),
  );

  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    const { data, error } = readWord(texts, part);
    setErrors(
      new Map(
        error?.issues.map(({ path, message }) => [path.join('.'), message]),
      ),
    );
    if (data) save.mutate(data, { onSuccess: onClose });
  }

  return (
    <Dialog
      isOpen
      purpose="form"
      width="min(30rem, calc(100vw - 2rem))"
      onOpenChange={onClose}
    >
      <form noValidate onSubmit={submit}>
        <Stack gap={4} padding={5}>
          <DialogHeader title={word === undefined ? 'Thêm từ' : 'Sửa từ'} />
          {word !== undefined && word.topicCount > 1 && (
            <Text as="p" color="secondary">
              {`Từ này có ở ${String(word.topicCount)} chủ đề, sửa ở đây thì các chủ đề đó đều đổi theo.`}
            </Text>
          )}
          <Selector
            label="Loại từ"
            width="100%"
            options={PARTS}
            value={part}
            onChange={setPart}
          />
          {TEXTS.map(({ name, label }) => {
            const message = errors.get(name);
            return (
              <TextInput
                key={name}
                label={label}
                width="100%"
                value={texts[name]}
                status={
                  message === undefined ? undefined : { type: 'error', message }
                }
                onChange={(text) => {
                  setTexts((all) => ({ ...all, [name]: text }));
                }}
              />
            );
          })}
          {word !== undefined && (
            <CheckboxInput
              label="Giáo viên đã duyệt"
              value={isReviewed}
              onChange={setIsReviewed}
            />
          )}
          {save.error !== null && (
            <Banner
              status="error"
              role="alert"
              title={failureText(save.error, {
                404: 'Mục này không còn nữa.',
                409:
                  word === undefined
                    ? 'Chủ đề này đã có từ đó với nghĩa đó.'
                    : 'Đã có một từ khác y như vậy.',
              })}
            />
          )}
          <HStack gap={2} justify="end">
            <Button label="Thôi" variant="ghost" onClick={onClose} />
            <Button
              label="Lưu"
              type="submit"
              variant="primary"
              isLoading={save.isPending}
            />
          </HStack>
        </Stack>
      </form>
    </Dialog>
  );
}
