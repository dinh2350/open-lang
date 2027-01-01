import type { ReactElement, SVGProps } from 'react';

/**
 * The app's own line icons, for the glyphs Astryx's registry does not have.
 * Pass one to Astryx's `Icon` as its `icon`: Icon sizes and colors it, and
 * keeps it hidden from screen readers unless it gets a `label`. Each is a
 * 24px outline drawn with `currentColor`, like Astryx's own icons, so it
 * follows the text color in light and dark mode.
 */
type IconProps = Readonly<SVGProps<SVGSVGElement>>;

/** The outline every icon shares; the caller's props come after it. */
function LineIcon({
  children,
  ...props
}: IconProps & { readonly children: ReactElement | ReactElement[] }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      width="1em"
      height="1em"
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  );
}

/** A microphone with a slash through it: the mic is off. */
export function MicrophoneOffIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
      <path d="M9 9v2a3 3 0 0 0 5.12 2.12" />
      <path d="M19 10v1a7 7 0 0 1-.78 3.22M16.95 16.95A7 7 0 0 1 5 11v-1" />
      <path d="M12 18v4m-4 0h8" />
      <path d="M3 3l18 18" />
    </LineIcon>
  );
}

/** A speech bubble with quotation marks: a good sentence to keep. */
export function PhraseIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M21 12a8 8 0 0 1-11.5 7.2L4 20.5l1.3-4.6A8 8 0 1 1 21 12z" />
      <path d="M9 10.5v2M9 10.5h1.5M14 10.5v2M14 10.5h1.5" />
    </LineIcon>
  );
}

/** An open book: a word or an expression. */
export function WordIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M12 6.5C10.5 5 8.5 4.5 3 4.5v14c5.5 0 7.5.5 9 2 1.5-1.5 3.5-2 9-2v-14c-5.5 0-7.5.5-9 2z" />
      <path d="M12 6.5v14" />
    </LineIcon>
  );
}

/** A pencil: a sentence put right. */
export function CorrectionIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4z" />
      <path d="M14.5 5.5l3 3" />
    </LineIcon>
  );
}

/** An ear: a sentence the Member did not hear. */
export function MissedIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M6 9a6 6 0 1 1 12 0c0 3-2 4.5-3.5 5.5S12.5 17 12.5 19a2.5 2.5 0 0 1-5 0" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 5 0c0 1.2-1 1.8-1.7 2.3" />
    </LineIcon>
  );
}

/** A notebook with lines: the notes of a Conversation. */
export function NotebookIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
      <path d="M3 7h4M3 12h4M3 17h4M10 8h6M10 12h6M10 16h4" />
    </LineIcon>
  );
}

/** A clipboard with a check mark: how the Member did. */
export function AssessmentIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M9 4H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2" />
      <path d="M9 3h6v3H9z" />
      <path d="M9 13.5l2 2 4-4.5" />
    </LineIcon>
  );
}

/** A house: the Start screen. */
export function HomeIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z" />
      <path d="M9.5 20.5V14h5v6.5" />
    </LineIcon>
  );
}

/** A winding road between two stops: the learning path. */
export function PathIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <circle cx="6" cy="19" r="2.25" />
      <circle cx="18" cy="5" r="2.25" />
      <path d="M8.25 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.75" />
    </LineIcon>
  );
}

/** A clock turned back: past Conversations. */
export function HistoryIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5" />
      <path d="M3.5 4v4.5H8M12 7.5V12l3 2" />
    </LineIcon>
  );
}

/** Rising bars: what was learned. */
export function ProgressIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M5 20v-6M12 20V9M19 20V4" />
    </LineIcon>
  );
}

/** A flame: days of study in a row. */
export function FlameIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M12 3c.5 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2-4.5.3 1.5 1 2.3 2 2.5C10.5 9 10 6 12 3z" />
    </LineIcon>
  );
}

/** Two speech bubbles: a talk. */
export function ChatIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M14 4H5a2 2 0 0 0-2 2v10l3.5-3H14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z" />
      <path d="M19 9a2 2 0 0 1 2 2v9l-3.5-3H11a2 2 0 0 1-1.7-1" />
    </LineIcon>
  );
}

/** Two arrows in a loop: say it again. */
export function RepeatIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M17 3l3.5 3.5L17 10" />
      <path d="M3.5 11.5v-1a4 4 0 0 1 4-4h13M7 21l-3.5-3.5L7 14" />
      <path d="M20.5 12.5v1a4 4 0 0 1-4 4h-13" />
    </LineIcon>
  );
}

/** Headphones: listening. */
export function ListenIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
      <path d="M4 14.5h2.5a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2zM20 14.5h-2.5a1 1 0 0 0-1 1V19a1 1 0 0 0 1 1h.5a2 2 0 0 0 2-2z" />
    </LineIcon>
  );
}

/** A target: a level check. */
export function LevelIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="0.75" />
    </LineIcon>
  );
}

/** A question mark in a circle: a quiz. */
export function QuizIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.5 9.5a2.5 2.5 0 1 1 3.7 2.2c-.8.45-1.2.9-1.2 1.8M12 16.5v.01" />
    </LineIcon>
  );
}

/** Arrows pointing back: say it slower. */
export function SlowIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M11.5 6L5 12l6.5 6zM19 6l-6.5 6 6.5 6z" />
    </LineIcon>
  );
}

/** A square in a circle: stop the lesson. */
export function EndIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.25 9.25h5.5v5.5h-5.5z" />
    </LineIcon>
  );
}

/** A check mark: done. */
export function DoneIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </LineIcon>
  );
}

/** Two people: the Users an Admin manages. */
export function UsersIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.9a3.5 3.5 0 0 1 0 6.2M18 14.3a6.5 6.5 0 0 1 3.5 5.7" />
    </LineIcon>
  );
}

/** A page of lines with a pen: the lessons an Admin writes. */
export function ContentIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M12 20H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3M8 8.5h6M8 12h3.5" />
      <path d="M14.5 20l.6-2.6 4.6-4.6 2 2-4.6 4.6z" />
    </LineIcon>
  );
}

/** Two speech bubbles with letters of two scripts: an interpreter. */
export function InterpretIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M3 5h9M7.5 3v2M10 5c-.8 3.2-3 5.8-6.5 7.2M5 8c1 2 2.8 3.5 5 4.2" />
      <path d="M12.5 20l4.25-10L21 20M14 16.75h5.5" />
    </LineIcon>
  );
}

/** A loudspeaker with waves: the translation is read aloud. */
export function VoiceIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
      <path d="M15.5 9a4.25 4.25 0 0 1 0 6M18 6.5a7.75 7.75 0 0 1 0 11" />
    </LineIcon>
  );
}

/** A loudspeaker with a cross: the translation is only shown. */
export function VoiceOffIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </LineIcon>
  );
}

/** Two arrows away from a line: each side reads its own half. */
export function FaceToFaceIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M3.5 12h17" />
      <path d="M12 8.5V3M9.5 5.5L12 3l2.5 2.5M12 15.5V21M9.5 18.5L12 21l2.5-2.5" />
    </LineIcon>
  );
}

/** Two bars: pause. */
export function PauseIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="M8.5 6v12M15.5 6v12" />
    </LineIcon>
  );
}

/** A microphone: start to listen. */
export function MicrophoneIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-4 0h8" />
    </LineIcon>
  );
}

/** A star: a moment worth coming back to. */
export function StarIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <path d="m12 3 2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z" />
    </LineIcon>
  );
}

/** An envelope: a message to send. */
export function MailIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7.5 8 6 8-6" />
    </LineIcon>
  );
}

/** A phone on a table: where it goes in a Meeting. */
export function PhoneOnTableIcon(props: IconProps): ReactElement {
  return (
    <LineIcon {...props}>
      <rect x="8.5" y="5" width="7" height="12" rx="1.5" />
      <path d="M2 20h20M4.5 8.5a5 5 0 0 0 0 5M19.5 8.5a5 5 0 0 1 0 5" />
    </LineIcon>
  );
}
