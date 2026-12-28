import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { TextInput as Field } from '@astryxdesign/core/TextInput';
import { type SyntheticEvent, useState } from 'react';
import { useAskTutor } from './use-ask-tutor';
import '@/layout/page.css';

/**
 * A line the Member types to the tutor, for when they cannot speak. It is
 * kept when it could not be sent.
 */
export function TextInput() {
  const askTutor = useAskTutor();
  const [text, setText] = useState('');
  const [hasFailed, setHasFailed] = useState(false);

  async function send(event: SyntheticEvent): Promise<void> {
    event.preventDefault();
    const line = text.trim();
    if (line === '') return;
    try {
      await askTutor(line);
      setText('');
      setHasFailed(false);
    } catch (error) {
      console.error('The line could not be sent:', error);
      setHasFailed(true);
    }
  }

  return (
    <Stack gap={2}>
      {hasFailed && (
        <Banner
          status="error"
          role="alert"
          title="Không gửi được. Hãy thử lại."
        />
      )}
      <form onSubmit={(event) => void send(event)}>
        <HStack gap={2} align="end">
          <div className="grow">
            <Field
              label="Gõ cho gia sư"
              isLabelHidden
              placeholder="Gõ cho gia sư…"
              width="100%"
              value={text}
              onChange={setText}
            />
          </div>
          <Button label="Gửi" className="fit" type="submit" />
        </HStack>
      </form>
    </Stack>
  );
}
