import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { Lesson } from '@open-lang/shared';
import { useState } from 'react';

/** The lesson's tasks on screen, which the Member ticks as they do them. */
export function LessonTasks({ lesson }: { readonly lesson: Lesson }) {
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  return (
    <Stack gap={2} align="start" className="lesson-tasks">
      <Text as="p" weight="bold">
        {lesson.title}
      </Text>
      {lesson.tasks.map((task) => (
        <CheckboxInput
          key={task}
          label={task}
          value={done.has(task)}
          onChange={(checked) => {
            const next = new Set(done);
            if (checked) next.add(task);
            else next.delete(task);
            setDone(next);
          }}
        />
      ))}
    </Stack>
  );
}
