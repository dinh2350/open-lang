import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  type TranslateRequest,
  TRANSLATION_LIMIT,
  translationSchema,
} from '@open-lang/shared';
import { useState } from 'react';
import { useAuth } from '@/auth/auth-context';

/** Reads a line aloud with the browser's voice, not the tutor's. */
function readAloud(text: string): void {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance);
}

/**
 * What the Member can do with a line the tutor finished: see it in
 * Vietnamese, hear it again and practise saying it.
 */
export function LineActions({
  text,
  onPractise,
}: {
  readonly text: string;
  readonly onPractise: () => void;
}) {
  const { authorizedFetch } = useAuth();
  const [meaning, setMeaning] = useState<string | null>(null);

  async function translate(): Promise<void> {
    const request: TranslateRequest = {
      text: text.slice(0, TRANSLATION_LIMIT),
    };
    try {
      const response = await authorizedFetch('/api/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      if (!response.ok) {
        throw new Error(`Translation failed: ${String(response.status)}`);
      }
      setMeaning(translationSchema.parse(await response.json()).meaning);
    } catch (error) {
      console.error('The line could not be translated:', error);
      setMeaning('Không dịch được.');
    }
  }

  return (
    <Stack gap={1}>
      <HStack gap={1} wrap="wrap">
        <Button
          label="Dịch"
          size="sm"
          variant="ghost"
          onClick={() => void translate()}
        />
        {'speechSynthesis' in globalThis && (
          <Button
            label="Đọc lại"
            size="sm"
            variant="ghost"
            onClick={() => {
              readAloud(text);
            }}
          />
        )}
        <Button
          label="Tập câu này"
          size="sm"
          variant="ghost"
          onClick={onPractise}
        />
      </HStack>
      <div role="status">
        {meaning !== null && (
          <Text as="p" color="secondary">
            {meaning}
          </Text>
        )}
      </div>
    </Stack>
  );
}
