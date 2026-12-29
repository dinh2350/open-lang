import { Button } from '@astryxdesign/core/Button';
import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import {
  LEARNING_PATHS,
  type LearningGoal,
  learningPath,
  type LearningPathId,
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

const REASONS: Readonly<Record<LearningPathId, string>> = {
  beginner:
    'Lộ trình này dạy những chuyện hằng ngày, và bỏ qua phần bạn đã biết.',
  office: 'Lộ trình này dạy những tình huống bạn gặp ở chỗ làm mỗi ngày.',
  confident:
    'Bạn đã nói chuyện được, nên mình tập kể chuyện, nêu ý kiến và nói những chuyện khó.',
};

/** Why this path suits someone who speaks this well. */
function reasonFor(id: LearningPathId, selfLevel: SelfLevel): string {
  if (selfLevel === 'none') {
    return 'Bạn đang làm quen lại với tiếng Anh, nên mình đi từ những câu đầu tiên.';
  }
  return REASONS[id];
}

interface PathQuestionsProps {
  readonly onChoose: (id: LearningPathId, selfLevel: SelfLevel) => void;
  /** Leaves the questions without an answer. */
  readonly onSkip: () => void;
}

/** Two questions, one at a time, then the path that suits the answers. */
export function PathQuestions({ onChoose, onSkip }: PathQuestionsProps) {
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
        {LEARNING_PATHS.map(({ id, title }) => (
          <Button
            key={id}
            label={title}
            variant="secondary"
            onClick={() => {
              onChoose(id, selfLevel);
            }}
          />
        ))}
      </Step>
    );
  }
  const suggested = learningPath(recommendedPath(goal, selfLevel));
  return (
    <Step
      key="suggestion"
      title={`Hợp với bạn: ${suggested.title}`}
      note={reasonFor(suggested.id, selfLevel)}
      isLater
    >
      <Button
        label="Học lộ trình này"
        variant="primary"
        onClick={() => {
          onChoose(suggested.id, selfLevel);
        }}
      />
      <Button
        label="Chọn lộ trình khác"
        variant="secondary"
        onClick={() => {
          setIsChoosing(true);
        }}
      />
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
