import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Stack } from '@astryxdesign/core/Stack';
import { useState } from 'react';
import { useLesson } from '@/lessons/use-catalog';
import type { ChosenLesson } from '@/lessons/use-chosen-lesson';

/**
 * The lesson's tasks on screen, which the Member ticks as they do them. They
 * lie over the tutor, so they fold up to the title and the count. Nothing until
 * the tasks are there: the lesson goes on without them.
 */
export function LessonTasks({ lesson }: { readonly lesson: ChosenLesson }) {
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const whole = useLesson(lesson.tasks === undefined ? lesson.id : undefined);
  const tasks = lesson.tasks ?? whole.data?.tasks;
  if (tasks === undefined) return null;
  return (
    <details open className="lesson-tasks">
      <summary>
        <span>{lesson.title}</span>
        <span
          className="lesson-tasks-count"
          data-done={done.size === tasks.length}
        >
          {`${String(done.size)}/${String(tasks.length)}`}
        </span>
      </summary>
      <Stack gap={2} align="start">
        {tasks.map((task) => (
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
    </details>
  );
}
