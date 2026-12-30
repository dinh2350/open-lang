import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { ScrollableArea } from '@astryxdesign/core/ScrollableArea';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import {
  type TextStreamData,
  useRoomContext,
  useTranscriptions,
  useVoiceAssistant,
} from '@livekit/components-react';
import { useMemo, useState } from 'react';
import { LineActions } from './line-actions';
import { MyRecording } from './my-recording';
import { SentenceCard } from './sentence-card';
import { TappableWords } from './tappable-words';
import { useTutorRequest } from './use-ask-tutor';
import { useStickToBottom } from './use-stick-to-bottom';
import './transcript-panel.css';

/** The attribute that groups the updates of one transcribed segment. */
const SEGMENT_ID = 'lk.segment_id';
/** The attribute that says a transcription will not change any more. */
const TRANSCRIPTION_FINAL = 'lk.transcription_final';

interface TranscriptLine {
  readonly key: string;
  readonly isMember: boolean;
  readonly text: string;
  readonly isLive: boolean;
}

/**
 * The Conversation's lines in the order they started. The Member's line is
 * live until its transcription is final. The Agent's streams never say they
 * are final, so its last line is live while it is speaking.
 */
function transcriptLines(
  transcriptions: readonly TextStreamData[],
  memberIdentity: string,
  agentIsSpeaking: boolean,
): TranscriptLine[] {
  const lastAgentIndex = transcriptions.findLastIndex(
    ({ participantInfo }) => participantInfo.identity !== memberIdentity,
  );
  return transcriptions.map(({ text, participantInfo, streamInfo }, index) => {
    const isMember = participantInfo.identity === memberIdentity;
    return {
      key: streamInfo.attributes?.[SEGMENT_ID] ?? streamInfo.id,
      isMember,
      text,
      isLive: isMember
        ? streamInfo.attributes?.[TRANSCRIPTION_FINAL] !== 'true'
        : agentIsSpeaking && index === lastAgentIndex,
    };
  });
}

/**
 * What the tutor and the Member say, as the Agent transcribes it, one line
 * per turn, labelled Gia sư or Bạn; the line being spoken is marked. The
 * text is the Agent's, so it is shown as plain text.
 *
 * The lines scroll inside their own box, which takes the height of its
 * parent, so a long Conversation never makes the page taller. The box follows
 * the newest line until the Member scrolls up to read; then Xuống cuối brings
 * them back. `isShown` is false while a layout hides the panel, which cannot
 * scroll then; it goes to the newest line when it is shown.
 *
 * Ẩn chữ blurs the lines and takes them from screen readers, so the Member
 * practises listening. It holds for this Conversation only.
 *
 * Each word of the tutor's lines is a button that asks the tutor what it
 * means.
 */
export function TranscriptPanel({ isShown }: { readonly isShown: boolean }) {
  const room = useRoomContext();
  const transcriptions = useTranscriptions();
  const { state: agentState } = useVoiceAssistant();
  const memberIdentity = room.localParticipant.identity;
  const agentIsSpeaking = agentState === 'speaking';
  const lines = useMemo(
    () => transcriptLines(transcriptions, memberIdentity, agentIsSpeaking),
    [transcriptions, memberIdentity, agentIsSpeaking],
  );
  const { ref, isAtBottom, scrollToBottom } = useStickToBottom(lines, isShown);
  const [isTextHidden, setIsTextHidden] = useState(false);
  const { ask, failure } = useTutorRequest();
  // The sentence being practised, and how many lines there were when it was:
  // what the Member says after that is compared with it.
  const [card, setCard] = useState<{ sentence: string; from: number } | null>(
    null,
  );
  const askMeaning = (word: string) => {
    ask(`Từ "${word}" nghĩa là gì?`);
  };
  return (
    <Stack className="transcript-panel" gap={2}>
      <div className="transcript-tools">
        <ToggleButton
          label={isTextHidden ? 'Hiện chữ' : 'Ẩn chữ'}
          size="sm"
          isPressed={isTextHidden}
          onPressedChange={setIsTextHidden}
        />
        <MyRecording />
      </div>
      {card !== null && (
        <SentenceCard
          sentence={card.sentence}
          said={lines
            .slice(card.from)
            .filter((line) => line.isMember)
            .map((line) => line.text)
            .join(' ')}
          onClose={() => {
            setCard(null);
          }}
        />
      )}
      {failure !== null && (
        <Banner status="error" role="alert" title={failure} />
      )}
      <ScrollableArea
        ref={ref}
        className="transcript-scroll"
        label="Các lượt nói"
        stickyContainment="always"
      >
        {lines.length === 0 ? (
          <Text as="p" color="secondary">
            Chữ của cuộc nói sẽ hiện ở đây.
          </Text>
        ) : (
          <Stack
            as="ol"
            gap={3}
            className={isTextHidden ? 'transcript-lines-hidden' : undefined}
            aria-hidden={isTextHidden}
          >
            {lines.map(({ key, isMember, text, isLive }) => (
              <Stack
                as="li"
                key={key}
                gap={1}
                className="transcript-line"
                data-who={isMember ? 'member' : 'tutor'}
              >
                <HStack gap={2} align="center">
                  <Text type="label" color="secondary">
                    {isMember ? 'Bạn' : 'Gia sư'}
                  </Text>
                  {isLive && <Badge variant="blue" label="Đang nói" />}
                </HStack>
                <Text as="p" className="transcript-words">
                  {isMember || isTextHidden ? (
                    text
                  ) : (
                    <TappableWords text={text} onWord={askMeaning} />
                  )}
                </Text>
                {!isMember && !isLive && !isTextHidden && (
                  <LineActions
                    text={text}
                    onPractise={() => {
                      setCard({ sentence: text, from: lines.length });
                    }}
                  />
                )}
              </Stack>
            ))}
          </Stack>
        )}
      </ScrollableArea>
      {lines.length > 0 && !isAtBottom && (
        <HStack justify="center">
          <Button
            label="Xuống cuối"
            size="sm"
            variant="secondary"
            onClick={scrollToBottom}
          />
        </HStack>
      )}
    </Stack>
  );
}
