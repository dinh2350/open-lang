import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Switch } from '@astryxdesign/core/Switch';
import { Text } from '@astryxdesign/core/Text';
import { useEffect, useRef, useState } from 'react';
import { speak } from '@/speech/speak';
import {
  canRecord,
  useVoiceRecording,
  type VoiceRecording,
} from '@/speech/use-voice-recording';
import { readHintChoice, saveHintChoice } from './hint-choice';
import { WordHint } from './word-hint';

const PROBLEMS = {
  refused:
    'Chưa dùng được micro. Hãy cho phép trang này dùng micro rồi thử lại.',
  empty: 'Chưa ghi được gì. Bấm ghi, đọc cả câu rồi mới dừng nhé.',
};

interface SentenceProps {
  readonly english: string;
  /** Which sentence it is, for the voice that reads it. */
  readonly turn: number;
}

/**
 * Đọc to câu này: the Member records themselves reading the sentence and hears
 * it beside the model voice. Not there in a browser that cannot record.
 */
export function SayItBack(props: SentenceProps) {
  return canRecord() ? <SayItBackCard {...props} /> : null;
}

function SayItBackCard({ english, turn }: SentenceProps) {
  const { status, problem, recording, start, stop } = useVoiceRecording();
  const mine = useMyVoice(recording);
  const [isHintOn, setIsHintOn] = useState(readHintChoice);

  const say = (text: string) => {
    mine.pause();
    speak(text, { turn });
  };

  return (
    <Stack gap={3} className="tile">
      <Stack gap={1}>
        <Text as="p" weight="bold">
          Đọc to câu này
        </Text>
        <Text as="p" type="supporting">
          Ghi giọng bạn rồi so với giọng mẫu. Bản ghi chỉ nằm trong trang này,
          không gửi đi đâu.
        </Text>
      </Stack>
      <HStack gap={2} wrap="wrap">
        {status === 'recording' ? (
          <Button label="Dừng ghi" variant="primary" onClick={stop} />
        ) : (
          <Button
            label={recording === null ? 'Ghi giọng tôi' : 'Ghi lại'}
            variant="secondary"
            isDisabled={status === 'asking'}
            onClick={() => {
              // Neither voice may end up in the recording.
              mine.pause();
              speechSynthesis.cancel();
              void start();
            }}
          />
        )}
        {recording !== null && (
          <Button
            label="Nghe lại tôi"
            variant="secondary"
            onClick={mine.play}
          />
        )}
        <Button
          label="Nghe mẫu"
          variant="secondary"
          isDisabled={status !== 'idle'}
          onClick={() => {
            say(english);
          }}
        />
      </HStack>
      <div role="status">
        {status === 'recording' && (
          <Text as="p" color="secondary">
            Đang ghi. Đọc xong thì bấm “Dừng ghi”.
          </Text>
        )}
      </div>
      {problem !== null && (
        <Banner status="warning" role="alert" title={PROBLEMS[problem]} />
      )}
      <Switch
        label="Gợi ý từ nên nghe lại"
        description="Tải một lần khoảng 60 MB, rồi máy bạn tự nghe bản ghi bằng Pronunciada."
        value={isHintOn}
        onChange={(isOn) => {
          setIsHintOn(isOn);
          saveHintChoice(isOn);
        }}
      />
      {isHintOn && recording !== null && (
        <WordHint
          key={recording.url}
          recording={recording.blob}
          english={english}
          onHear={say}
        />
      )}
    </Stack>
  );
}

/** Plays the recording, one playing at a time, and none after leaving. */
function useMyVoice(recording: VoiceRecording | null) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const pause = () => audio.current?.pause();
  useEffect(() => () => audio.current?.pause(), []);
  return {
    pause,
    play: () => {
      if (recording === null) return;
      pause();
      speechSynthesis.cancel();
      audio.current = new Audio(recording.url);
      audio.current.play().catch((error: unknown) => {
        console.error('The recording could not be played:', error);
      });
    },
  };
}
