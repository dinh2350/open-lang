import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  type LearningGoal,
  type PathSummary,
  recommendedPath,
  type SelfLevel,
} from '@open-lang/shared';
import { type ReactNode, useState } from 'react';

const GOALS: readonly { readonly id: LearningGoal; readonly label: string }[] =
  [
    { id: 'daily', label: 'Giao tiếp hằng ngày' },
    { id: 'work', label: 'Dùng trong công việc' },
  ];

const LEVELS: readonly { readonly id: SelfLevel; readonly label: string }[] = [
  { id: 'none', label: 'Gần như chưa nói được' },
  { id: 'some', label: 'Nói được vài câu đơn giản' },
  { id: 'chat', label: 'Trò chuyện được, còn lúng túng' },
];

/** Why this path suits someone who speaks this well. */
function reasonFor({ slug, audience }: PathSummary, selfLevel: SelfLevel) {
  if (selfLevel === 'none') {
    return 'Bạn đang làm quen lại với tiếng Anh, nên mình đi từ những câu đầu tiên.';
  }
  switch (slug) {
    case 'foundation':
      return 'Lộ trình này dạy những chuyện hằng ngày, và bỏ qua phần bạn đã biết.';
    case 'work':
      return 'Lộ trình này dạy những tình huống bạn gặp ở chỗ làm mỗi ngày.';
    default:
      return audience;
  }
}

interface PathQuestionsProps {
  /** The paths to choose from: one at least. */
  readonly paths: readonly PathSummary[];
  readonly onChoose: (slug: string, selfLevel: SelfLevel) => void;
  /** Leaves the questions without an answer. */
  readonly onSkip: () => void;
}

/** Two questions, one at a time, then the path that suits the answers. */
export function PathQuestions({ paths, onChoose, onSkip }: PathQuestionsProps) {
  const [goal, setGoal] = useState<LearningGoal | null>(null);
  const [selfLevel, setSelfLevel] = useState<SelfLevel | null>(null);
  const [isChoosing, setIsChoosing] = useState(false);

  if (goal === null) {
    return (
      <Step title="Bạn học tiếng Anh để làm gì?" note="Câu 1/2">
        {GOALS.map(({ id, label }) => (
          <Button
            key={id}
            label={label}
            variant="secondary"
            onClick={() => {
              setGoal(id);
            }}
          />
        ))}
        <Button label="Để sau" variant="ghost" onClick={onSkip} />
      </Step>
    );
  }
  if (selfLevel === null) {
    return (
      <Step
        key="level"
        title="Hiện bạn nói được tới đâu?"
        note="Câu 2/2"
        isLater
      >
        {LEVELS.map(({ id, label }) => (
          <Button
            key={id}
            label={label}
            variant="secondary"
            onClick={() => {
              setSelfLevel(id);
            }}
          />
        ))}
        <Button
          label="Quay lại"
          variant="ghost"
          onClick={() => {
            setGoal(null);
          }}
        />
      </Step>
    );
  }
  if (isChoosing) {
    return (
      <Step key="all" title="Chọn một lộ trình" isLater>
        {paths.map(({ slug, title }) => (
          <Button
            key={slug}
            label={title}
            variant="secondary"
            onClick={() => {
              onChoose(slug, selfLevel);
            }}
          />
        ))}
      </Step>
    );
  }
  const slug = recommendedPath(goal, selfLevel);
  const suggested = paths.find((path) => path.slug === slug) ?? paths[0];
  return (
    <Step
      key="suggestion"
      title={`Hợp với bạn: ${suggested.title}`}
      note={reasonFor(suggested, selfLevel)}
      isLater
    >
      <Button
        label="Học lộ trình này"
        variant="primary"
        onClick={() => {
          onChoose(suggested.slug, selfLevel);
        }}
      />
      {paths.length > 1 && (
        <Button
          label="Chọn lộ trình khác"
          variant="secondary"
          onClick={() => {
            setIsChoosing(true);
          }}
        />
      )}
    </Step>
  );
}

/** Moves the focus to what replaced the button that was pressed. */
function focusHeading(heading: HTMLElement | null): void {
  heading?.focus();
}

function Step({
  title,
  note,
  isLater = false,
  children,
}: {
  readonly title: string;
  readonly note?: string;
  /** It replaces another step, so it takes the focus. */
  readonly isLater?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <Stack gap={2}>
      <Heading
        level={2}
        justify="center"
        tabIndex={-1}
        ref={isLater ? focusHeading : undefined}
      >
        {title}
      </Heading>
      {note !== undefined && (
        <Text as="p" color="secondary" justify="center">
          {note}
        </Text>
      )}
      {children}
    </Stack>
  );
}
