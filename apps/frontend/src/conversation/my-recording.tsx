import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import { useLocalParticipant } from '@livekit/components-react';
import { useState } from 'react';
import { useMyRecording } from './use-my-recording';

/**
 * Ghi giọng tôi and Nghe lại tôi: off until the Member switches it on, so
 * nothing of them is recorded without their saying so.
 */
export function MyRecording() {
  const [isOn, setIsOn] = useState(false);
  const { url, isSupported } = useMyRecording(isOn);
  const { isMicrophoneEnabled } = useLocalParticipant();
  // Without a microphone there is nothing to offer.
  if (!isSupported || !(isMicrophoneEnabled || isOn)) return null;
  return (
    <Stack gap={1}>
      <HStack gap={2} justify="end">
        <ToggleButton
          label="Ghi giọng tôi"
          size="sm"
          isPressed={isOn}
          onPressedChange={setIsOn}
        />
        {url !== null && (
          <Button
            label="Nghe lại tôi"
            size="sm"
            variant="secondary"
            onClick={() => {
              new Audio(url).play().catch((error: unknown) => {
                console.error('The recording could not be played:', error);
              });
            }}
          />
        )}
      </HStack>
      {isOn && (
        <Text as="p" type="supporting">
          Đang giữ lượt bạn vừa nói trên máy này, không gửi đi đâu. Rời buổi học
          là mất.
        </Text>
      )}
    </Stack>
  );
}
