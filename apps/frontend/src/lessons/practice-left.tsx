import { Link } from '@astryxdesign/core/Link';

/** Opens a short practice of the sentences left; nothing when none is. */
export function PracticeLeft({
  lessonId,
  left,
}: {
  readonly lessonId: string;
  /** How many sentences the Member has not said alone yet. */
  readonly left: number;
}) {
  if (left === 0) return null;
  return (
    <Link href={`/?lesson=${lessonId}&only=missing`}>
      {`Học nốt ${String(left)} câu còn thiếu`}
    </Link>
  );
}
