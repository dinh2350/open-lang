import { Banner } from '@astryxdesign/core/Banner';
import type { CharacterId, LessonMode } from '@open-lang/shared';
import {
  RoomAudioRenderer,
  SessionProvider,
  useAgent,
  useSession,
} from '@livekit/components-react';
import {
  ConnectionState,
  MediaDeviceFailure,
  RemoteTrackPublication,
  type Room,
  RoomEvent,
} from 'livekit-client';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { useAuth } from '@/auth/auth-context';
import { TutorAvatar } from '@/avatar/tutor-avatar';
import { ControlsBar } from './controls-bar';
import { NotesEmpty, NotesPanel, useNoteCount } from './notes-panel';
import type { PendingNoteChange } from './pending-note-changes';
import { createRoomTokenSource } from './room-token-source';
import { RetellCard } from './retell-card';
import { SidePanel } from './side-panel';
import { LessonTasks } from './lesson-tasks';
import { TextInput } from './text-input';
import { TalkTimeUsedUpError } from './talk-time-api';
import { TranscriptPanel } from './transcript-panel';
import { useWakeLock } from './use-wake-lock';
import { useNotesRpc } from './use-notes-rpc';
import { useIsTalkTimeEnding } from './use-talk-time';
import { usePanelRpc } from './use-panel-rpc';
import { usePendingNoteChanges } from './use-pending-note-changes';
import { type PanelId, useSidePanel } from './use-side-panel';
import { useUnseenNotes } from './use-unseen-notes';
import './conversation-layout.css';
import { useLesson } from '@/lessons/use-catalog';
import type { ChosenLesson } from '@/lessons/use-chosen-lesson';

/** Why a Conversation could not go on. */
export type ConversationFailure =
  | 'microphone-denied'
  | 'start-failed'
  | 'agent-unavailable'
  | 'talk-time-used-up';

interface ConversationSessionProps {
  /** The lesson of the path this Conversation is, when it is one. */
  readonly lesson?: ChosenLesson;
  /** The kind of Conversation the Member asked for. */
  readonly mode: LessonMode;
  /** Who teaches; the Conversation keeps the one it started with. */
  readonly character: CharacterId;
  /** The LiveKit Room the Conversation connects through. */
  readonly room: Room;
  /**
   * How long the Conversation waits for the Agent to join and start
   * listening before it fails with `agent-unavailable`.
   */
  readonly agentJoinTimeoutMilliseconds: number;
  /** Called once when the Conversation fails; it then leaves its room. */
  readonly onFailed: (failure: ConversationFailure) => void;
  /**
   * Called once when the Conversation ends: by Kết thúc, or because the Room
   * disconnected after it joined. It gets the name of the room this
   * Conversation joined, or null when it never joined one.
   */
  readonly onEnded: (roomName: string | null) => void;
}

/**
 * Why Start failed: the Member denied the microphone or has no talk time left
 * today, or something else went wrong, which is logged for developers.
 */
function startFailure(error: unknown): ConversationFailure {
  if (
    MediaDeviceFailure.getFailure(error) === MediaDeviceFailure.PermissionDenied
  ) {
    return 'microphone-denied';
  }
  if (error instanceof TalkTimeUsedUpError) {
    return 'talk-time-used-up';
  }
  console.error('The Conversation failed to start:', error);
  return 'start-failed';
}

/**
 * One Conversation, from the moment the Member pressed Bắt đầu: it mounts
 * then, so the session's own Room Token request, which `useSession` makes on
 * mount, is the Conversation's Room Token, and it starts at once. Mount one
 * per Conversation, keyed by it. The tutor fills the screen, as in a
 * video call, with how they are doing and the controls at the bottom; Cuộc nói
 * and Ghi chú open what is said and the Notes the tutor writes in a side panel
 * beside the tutor, or under them on a phone.
 */
export function ConversationSession({
  room,
  mode,
  lesson,
  character: chosen,
  agentJoinTimeoutMilliseconds,
  onFailed,
  onEnded,
}: ConversationSessionProps) {
  const { authorizedFetch } = useAuth();
  const whole = useLesson(lesson?.id);
  const [character] = useState(chosen);
  const [roomTokenSource] = useState(() =>
    createRoomTokenSource(authorizedFetch, {
      mode,
      lessonId: lesson?.id,
      onlyMissing: lesson?.onlyMissing,
      character,
    }),
  );
  const session = useSession(roomTokenSource, {
    room,
    agentConnectTimeoutMilliseconds: agentJoinTimeoutMilliseconds,
  });
  const agent = useAgent(session);
  const [failure, setFailure] = useState<ConversationFailure | null>(null);
  const { panel, toggle, show, close } = useSidePanel();
  const { pending, add } = usePendingNoteChanges();
  // Before the effect that starts the session: setPanel and notesChanged are
  // there before the Room joins.
  usePanelRpc(room, { show, close });
  useNotesRpc(room, add);
  useWakeLock();
  // The Agent's failed state clears once the room disconnects, so keep it.
  if (agent.state === 'failed' && failure === null) {
    setFailure('agent-unavailable');
  }

  // Strict mode runs a mount effect twice; a session starts only once.
  const started = useRef(false);
  const startSession = useEffectEvent(() => session.start());
  useEffect(() => {
    if (started.current) {
      return;
    }
    started.current = true;
    startSession().catch((error: unknown) => {
      setFailure(startFailure(error));
    });
  }, []);

  const reportFailure = useEffectEvent(onFailed);
  useEffect(() => {
    if (failure !== null) {
      reportFailure(failure);
    }
  }, [failure]);

  // A Conversation that failed leaves its room, even when the room finished
  // connecting after the failure.
  const { connectionState, end } = session;
  useEffect(() => {
    if (failure !== null && connectionState !== ConnectionState.Disconnected) {
      void end();
    }
  }, [failure, connectionState, end]);

  // The room this Conversation joined, from the moment it joined. The Room
  // lives as long as the tab and keeps the name of the last room it joined,
  // so its name means this Conversation's room only after this Connected.
  const joinedRoom = useRef<string | null>(null);
  const [roomName, setRoomName] = useState<string | null>(null);
  // Set when the Conversation ends, so it ends once.
  const ended = useRef(false);
  async function finish(): Promise<void> {
    if (ended.current) {
      return;
    }
    ended.current = true;
    const roomName = joinedRoom.current;
    await end();
    onEnded(roomName);
  }
  // The Room disconnecting after it joined, without Kết thúc or a failure,
  // ends the Conversation too: the Agent ended it, or the room was deleted.
  const disconnected = useEffectEvent(() => {
    if (joinedRoom.current !== null && failure === null) {
      void finish();
    }
  });
  useEffect(() => {
    const onConnected = () => {
      joinedRoom.current = room.name;
      setRoomName(room.name);
    };
    const onDisconnected = () => {
      disconnected();
    };
    room.on(RoomEvent.Connected, onConnected);
    room.on(RoomEvent.Disconnected, onDisconnected);
    return () => {
      room.off(RoomEvent.Connected, onConnected);
      room.off(RoomEvent.Disconnected, onDisconnected);
    };
  }, [room]);

  // Whether the tutor's character plays the voice, instead of the room.
  const [isVoiceTaken, setIsVoiceTaken] = useState(false);

  const isTalkTimeEnding = useIsTalkTimeEnding(roomName);
  const noteCount = useNoteCount(roomName, pending);
  const hasUnseenNotes = useUnseenNotes(noteCount, panel === 'notes');

  const tutorVoice = agent.microphoneTrack?.publication;

  if (failure !== null) {
    return null;
  }
  return (
    <SessionProvider session={session}>
      <div className="conversation-screen">
        <div
          className="conversation-body"
          data-panel-open={String(panel !== null)}
        >
          <div className="conversation-stage">
            <TutorAvatar
              state={agent.state}
              audioTrack={agent.microphoneTrack}
              character={character}
              scene={whole.data?.role?.scene}
              onVoiceTaken={setIsVoiceTaken}
            />
            {lesson !== undefined && lesson.onlyMissing !== true && (
              <LessonTasks lesson={lesson} />
            )}
            {mode === 'retell' && (
              <RetellCard
                isReady={agent.canListen}
                voice={
                  tutorVoice instanceof RemoteTrackPublication
                    ? tutorVoice
                    : undefined
                }
              />
            )}
          </div>
          <SidePanel
            panel={panel}
            onSelect={(selected: PanelId) => {
              // The selected tab is pressed again: it stays open.
              if (selected !== panel) {
                toggle(selected);
              }
            }}
            onClose={close}
            noteCount={noteCount}
            transcript={
              <>
                <TranscriptPanel isShown={panel === 'transcript'} />
                <TextInput />
              </>
            }
            notes={<Notes roomName={roomName} pending={pending} />}
          />
        </div>
        {isTalkTimeEnding && (
          <Banner
            status="warning"
            title="Sắp hết giờ nói hôm nay: còn khoảng 1 phút."
          />
        )}
        <ControlsBar
          agentState={agent.state}
          panel={panel}
          onTogglePanel={toggle}
          noteCount={noteCount}
          hasUnseenNotes={hasUnseenNotes}
          onEnd={() => void finish()}
        />
      </div>
      {/* Silent, not muted: muting would stop the voice being sent. */}
      <RoomAudioRenderer volume={isVoiceTaken ? 0 : 1} />
    </SessionProvider>
  );
}

/** The Notes of the room once it is joined; before, there are none. */
function Notes({
  roomName,
  pending,
}: {
  readonly roomName: string | null;
  readonly pending: readonly PendingNoteChange[];
}) {
  return roomName === null ? (
    <NotesEmpty />
  ) : (
    <NotesPanel roomName={roomName} pending={pending} />
  );
}
