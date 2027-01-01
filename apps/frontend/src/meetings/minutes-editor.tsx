import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  MEETING_LIMITS,
  type MeetingDetail,
  type MeetingTask,
  type Minutes,
  type MinutesPoint,
  type MinutesSection,
} from '@open-lang/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type SyntheticEvent, useState } from 'react';
import { useMeetingsApi } from './use-meetings-api';
import './minutes-editor.css';

/** A section being edited: its points as lines of one text. */
interface SectionDraft {
  readonly key: string;
  readonly heading: string;
  readonly text: string;
  readonly before: readonly MinutesPoint[];
}

/** What a section without a heading is called. */
const NAMELESS = 'Khác';

/**
 * Reads the lines of an edited section. A line left alone stays what it was; a
 * changed or new one is the Member's own. While no line was added or removed,
 * a changed line keeps where in the Meeting it came from.
 */
export function editedPoints(
  text: string,
  before: readonly MinutesPoint[],
): MinutesPoint[] {
  const lines = text
    .split('\n')
    .map((line) =>
      line
        .replace(/^\s*[-•]\s*/, '')
        .trim()
        .slice(0, MEETING_LIMITS.point),
    )
    .filter((line) => line !== '');
  return lines.slice(0, MEETING_LIMITS.points).map(
    (line, place) =>
      before.find((point) => point.text === line) ?? {
        text: line,
        isMine: true,
        lineIds:
          lines.length === before.length ? (before[place]?.lineIds ?? []) : [],
      },
  );
}

const draftOf = (section?: MinutesSection): SectionDraft => ({
  key: crypto.randomUUID(),
  heading: section?.heading ?? '',
  text: section?.points.map(({ text }) => text).join('\n') ?? '',
  before: section?.points ?? [],
});

const orNull = (text: string | null): string | null => {
  const words = text?.trim() ?? '';
  return words === '' ? null : words;
};

/** Lets the Member put right what the AI wrote, and add to it. */
export function MinutesEditor({
  meeting,
  minutes,
  onDone,
}: {
  readonly meeting: MeetingDetail;
  readonly minutes: Minutes;
  readonly onDone: () => void;
}) {
  const { api, listKey, keyOf } = useMeetingsApi();
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(meeting.title);
  const [sections, setSections] = useState(() => minutes.sections.map(draftOf));
  const [tasks, setTasks] = useState<readonly MeetingTask[]>(minutes.tasks);

  const save = useMutation({
    mutationFn: async () => {
      if (title.trim() !== meeting.title) {
        await api.update(meeting.id, { title });
      }
      await api.saveMinutes(meeting.id, {
        sections: sections
          .map(({ heading, text, before }) => ({
            heading: heading.trim() || NAMELESS,
            points: editedPoints(text, before),
          }))
          .filter(({ points }) => points.length > 0),
        tasks: tasks
          .filter(({ text }) => text.trim() !== '')
          .map((task) => {
            const old = minutes.tasks.find(({ id }) => id === task.id);
            return {
              ...task,
              isMine: task.isMine || old?.text !== task.text,
              owner: orNull(task.owner),
              due: orNull(task.due),
            };
          }),
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: listKey, exact: true }),
        queryClient.invalidateQueries({ queryKey: keyOf(meeting.id) }),
      ]);
      onDone();
    },
  });

  const changeSection = (key: string, changes: Partial<SectionDraft>) => {
    setSections((all) =>
      all.map((section) =>
        section.key === key ? { ...section, ...changes } : section,
      ),
    );
  };
  const changeTask = (id: string, changes: Partial<MeetingTask>) => {
    setTasks((all) =>
      all.map((task) => (task.id === id ? { ...task, ...changes } : task)),
    );
  };

  return (
    <form
      className="minutes-editor"
      onSubmit={(event: SyntheticEvent) => {
        event.preventDefault();
        if (!save.isPending) save.mutate();
      }}
    >
      <TextInput
        label="Tên cuộc họp"
        width="100%"
        value={title}
        onChange={(typed) => {
          setTitle(typed.slice(0, MEETING_LIMITS.title));
        }}
      />
      {sections.map(({ key, heading, text }, place) => (
        <Stack key={key} gap={2}>
          <TextInput
            label={`Mục ${String(place + 1)}`}
            width="100%"
            value={heading}
            onChange={(typed) => {
              changeSection(key, { heading: typed });
            }}
          />
          <TextArea
            label={`Các ý của mục ${String(place + 1)}, mỗi dòng một ý`}
            isLabelHidden
            width="100%"
            rows={Math.max(3, text.split('\n').length + 1)}
            value={text}
            onChange={(typed) => {
              changeSection(key, { text: typed });
            }}
          />
        </Stack>
      ))}
      <HStack>
        <Button
          label="Thêm mục"
          variant="secondary"
          onClick={() => {
            setSections((all) => [...all, draftOf()]);
          }}
        />
      </HStack>
      <fieldset className="task-editors">
        <legend>Việc cần làm</legend>
        {tasks.map((task, place) => {
          const name = `Việc ${String(place + 1)}`;
          return (
            <div key={task.id} className="task-editor">
              <TextInput
                label={name}
                width="100%"
                value={task.text}
                onChange={(typed) => {
                  changeTask(task.id, {
                    text: typed.slice(0, MEETING_LIMITS.point),
                  });
                }}
              />
              <div className="task-duty">
                <TextInput
                  label={`${name}: ai làm`}
                  width="100%"
                  value={task.owner ?? ''}
                  onChange={(typed) => {
                    changeTask(task.id, { owner: typed });
                  }}
                />
                <TextInput
                  label={`${name}: hạn`}
                  width="100%"
                  value={task.due ?? ''}
                  onChange={(typed) => {
                    changeTask(task.id, { due: typed });
                  }}
                />
                <Button
                  label={`Bỏ việc ${String(place + 1)}`}
                  variant="ghost"
                  onClick={() => {
                    setTasks((all) => all.filter(({ id }) => id !== task.id));
                  }}
                />
              </div>
            </div>
          );
        })}
        <HStack>
          <Button
            label="Thêm việc"
            variant="secondary"
            onClick={() => {
              setTasks((all) => [
                ...all,
                {
                  id: crypto.randomUUID(),
                  text: '',
                  isMine: true,
                  lineIds: [],
                  owner: null,
                  due: null,
                },
              ]);
            }}
          />
        </HStack>
      </fieldset>
      {save.isError && (
        <Banner
          status="error"
          role="alert"
          title="Chưa lưu được. Hãy bấm Lưu lần nữa."
        />
      )}
      <div className="minutes-editor-foot">
        <Text as="p" type="supporting" color="secondary">
          Chữ bạn sửa sẽ thành chữ của bạn.
        </Text>
        <Button label="Thôi" variant="ghost" onClick={onDone} />
        <Button
          label="Lưu"
          variant="primary"
          type="submit"
          isLoading={save.isPending}
        />
      </div>
    </form>
  );
}
