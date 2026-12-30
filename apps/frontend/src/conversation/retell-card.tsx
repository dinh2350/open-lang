import { Button } from '@astryxdesign/core/Button';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { ToggleButton } from '@astryxdesign/core/ToggleButton';
import {
  type TextStreamData,
  useRoomContext,
  useTranscriptions,
} from '@livekit/components-react';
import type { RemoteTrackPublication } from 'livekit-client';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { wordsOf } from './matched-words';
import { useTutorRequest } from './use-ask-tutor';
import './retell-card.css';

/** How long each round lasts, in seconds: every round less than the last. */
const PACES = [
  { label: '2 – 1½ – 1 phút', seconds: [120, 90, 60] },
  { label: '4 – 3 – 2 phút', seconds: [240, 180, 120] },
] as const;

const ROUNDS = 3;
const TICK_MILLISECONDS = 250;

/** One telling: when it ran, and how many lines there were at each end. */
interface Round {
  readonly startedAt: number;
  readonly fromLine: number;
  readonly endedAt?: number;
  readonly toLine?: number;
}

/** Minutes and seconds, such as 1:05. */
function clock(seconds: number): string {
  return `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`;
}

/**
 * How many words the Member said in the round. Their last words are written
 * down a moment after it, so it goes on until the tutor answers or the next
 * round starts.
 */
function wordsIn(
  { fromLine, toLine }: Round,
  next: Round | undefined,
  lines: readonly TextStreamData[],
  memberIdentity: string,
): number {
  const isMember = ({ participantInfo }: TextStreamData) =>
    participantInfo.identity === memberIdentity;
  const answer = lines.findIndex(
    (line, index) => index >= (toLine ?? Infinity) && !isMember(line),
  );
  const end = Math.min(
    answer === -1 ? lines.length : answer,
    next?.fromLine ?? lines.length,
  );
  return lines
    .slice(fromLine, end)
    .filter(isMember)
    .reduce((count, { text }) => count + wordsOf(text).length, 0);
}

/**
 * Nói lại 3 lần: the Member tells the tutor the same thing three times, each
 * time in less time. The tutor's voice is off while they tell it, so a pause to
 * think is not taken from them, and it answers between the rounds.
 */
export function RetellCard({
  voice,
  isReady,
}: {
  /** The tutor's voice, once there is one. */
  readonly voice: Pick<RemoteTrackPublication, 'setEnabled'> | undefined;
  /** Whether the tutor is there to listen. */
  readonly isReady: boolean;
}) {
  const { localParticipant } = useRoomContext();
  const lines = useTranscriptions();
  const { ask, failure } = useTutorRequest();
  const [pace, setPace] = useState<(typeof PACES)[number]>(PACES[0]);
  const [rounds, setRounds] = useState<readonly Round[]>([]);
  const [now, setNow] = useState(0);
  // A slow page may tick again before it shows the round as over.
  const finished = useRef(0);

  const last = rounds.at(-1);
  const isRunning = last !== undefined && last.endedAt === undefined;
  const told = isRunning ? rounds.length - 1 : rounds.length;
  // The round being told, or the one to tell next; none after the third.
  const limit = told < ROUNDS ? pace.seconds[told] : undefined;
  const elapsed = isRunning
    ? Math.floor(Math.max(0, now - last.startedAt) / 1000)
    : 0;

  function start(): void {
    const at = Date.now();
    setNow(at);
    setRounds([...rounds, { startedAt: at, fromLine: lines.length }]);
  }

  function finish(at: number): void {
    if (!isRunning || finished.current === rounds.length) return;
    finished.current = rounds.length;
    setRounds([
      ...rounds.slice(0, -1),
      { ...last, endedAt: at, toLine: lines.length },
    ]);
    ask(`Mình kể xong lượt ${String(rounds.length)} rồi.`);
  }

  const tick = useEffectEvent(() => {
    const at = Date.now();
    setNow(at);
    if (
      isRunning &&
      limit !== undefined &&
      at - last.startedAt >= limit * 1000
    ) {
      finish(at);
    }
  });
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => {
      tick();
    }, TICK_MILLISECONDS);
    return () => {
      clearInterval(timer);
    };
  }, [isRunning]);

  useEffect(() => {
    if (!isRunning || voice === undefined) return;
    voice.setEnabled(false);
    return () => {
      voice.setEnabled(true);
    };
  }, [isRunning, voice]);

  return (
    <Stack gap={3} align="start" className="lesson-tasks retell-card">
      <Text as="p" weight="bold">
        {limit === undefined
          ? 'Nói lại 3 lần'
          : `Nói lại 3 lần · Lượt ${String(told + 1)}/${String(ROUNDS)}`}
      </Text>
      {rounds.length === 0 && (
        <>
          <Text as="p" className="retell-intro">
            Chọn với gia sư một chuyện quen thuộc, rồi kể chuyện đó ba lượt,
            lượt sau ngắn hơn lượt trước.
          </Text>
          <div className="retell-paces">
            {PACES.map((option) => (
              <ToggleButton
                key={option.label}
                label={option.label}
                size="sm"
                isPressed={option === pace}
                onPressedChange={() => {
                  setPace(option);
                }}
              />
            ))}
          </div>
        </>
      )}
      {limit !== undefined && (
        <div className="retell-round">
          <div role="timer" className="retell-clock">
            {clock(Math.max(0, limit - elapsed))}
          </div>
          {isRunning ? (
            <Button
              label="Kể xong"
              variant="primary"
              onClick={() => {
                finish(Date.now());
              }}
            />
          ) : (
            <Button
              label="Bắt đầu kể"
              variant="primary"
              isDisabled={!isReady}
              onClick={start}
            />
          )}
        </div>
      )}
      {isRunning && (
        <Text as="p" color="secondary">
          Gia sư đang im lặng nghe bạn kể.
        </Text>
      )}
      {failure !== null && (
        <Text as="p" role="alert">
          Chưa báo được cho gia sư. Bạn hãy nói: “Mình kể xong rồi.”
        </Text>
      )}
      <Stack as="ul" gap={1} className="retell-rounds">
        {rounds.slice(0, told).map((round, index) => (
          <li key={round.startedAt}>
            <RoundResult
              number={index + 1}
              words={wordsIn(
                round,
                rounds[index + 1],
                lines,
                localParticipant.identity,
              )}
              seconds={((round.endedAt ?? 0) - round.startedAt) / 1000}
            />
          </li>
        ))}
      </Stack>
      {limit === undefined && (
        <Text as="p">Xong ba lượt. Nghe gia sư nhận xét nhé.</Text>
      )}
    </Stack>
  );
}

function RoundResult({
  number,
  words,
  seconds,
}: {
  readonly number: number;
  readonly words: number;
  readonly seconds: number;
}) {
  // A round ended at once has no speed to speak of.
  const perMinute = Math.round(words / (Math.max(seconds, 1) / 60));
  return (
    <Text>
      {words === 0
        ? `Lượt ${String(number)}: —`
        : `Lượt ${String(number)}: ${String(words)} từ · ${String(perMinute)} từ/phút`}
    </Text>
  );
}
