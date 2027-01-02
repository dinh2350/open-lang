import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import type { AdminLesson, LessonDraft } from '@open-lang/shared';
import {
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useState,
} from 'react';
import { addPart, ContentError, saveLesson } from './content-api';
import {
  emptySentence,
  emptyTask,
  isSharedChange,
  type LessonForm,
  movedAt,
  readForm,
  type Row,
  toForm,
} from './lesson-form';
import { failureText, useContentChange } from './use-content';

const errorStatus = (message: string | undefined) =>
  message === undefined ? undefined : ({ type: 'error', message } as const);

/** Warns before the tab closes on what is not saved. */
function useUnsavedWarning(isChanged: boolean): void {
  useEffect(() => {
    if (!isChanged) return undefined;
    const warn = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
    };
    globalThis.addEventListener('beforeunload', warn);
    return () => {
      globalThis.removeEventListener('beforeunload', warn);
    };
  }, [isChanged]);
}

function saveLabel(lesson: AdminLesson | undefined): string {
  if (lesson === undefined) return 'Thêm bài';
  return lesson.status === 'published'
    ? 'Lưu và cập nhật cho người học'
    : 'Lưu';
}

/**
 * Writes a lesson: a new one, or one that is there. What is wrong is said
 * beside its field, and nothing is sent until it is right. If someone else
 * saved the lesson meanwhile, the Admin is told and nothing is overwritten.
 */
export function LessonEditor({
  topicId,
  lesson,
  kind,
  onClose,
}: {
  readonly topicId: string;
  /** The lesson to change, as the backend has it now; none for a new one. */
  readonly lesson?: AdminLesson;
  /** The kind of a new lesson. */
  readonly kind: LessonDraft['kind'];
  /** With what was done, or nothing when the Admin gave up. */
  readonly onClose: (done?: string) => void;
}) {
  // The lesson the Admin began with: a save names it, so it never undoes a
  // change that came after.
  const [began, setBegan] = useState(lesson);
  const [form, setForm] = useState(() => toForm(lesson ?? kind));
  const [isChanged, setIsChanged] = useState(false);
  const [errors, setErrors] = useState<ReadonlyMap<string, string>>(new Map());
  const save = useContentChange(
    async (authorizedFetch, draft: LessonDraft): Promise<void> => {
      if (began === undefined) {
        await addPart(authorizedFetch, {
          level: 'lesson',
          parentId: topicId,
          draft,
        });
      } else {
        await saveLesson(authorizedFetch, began.id, {
          lesson: draft,
          isReviewed: form.isReviewed,
          updatedAt: began.updatedAt,
        });
      }
    },
  );
  const isOutdated =
    save.error instanceof ContentError && save.error.status === 409;
  useUnsavedWarning(isChanged);

  const write = (change: Partial<LessonForm>): void => {
    setForm((before) => ({ ...before, ...change }));
    setIsChanged(true);
  };

  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    const read = readForm(form);
    setErrors(read.errors ?? new Map());
    if (read.lesson === undefined) return;
    const { title } = read.lesson;
    save.mutate(read.lesson, {
      onSuccess: () => {
        onClose(
          began === undefined
            ? `Đã thêm bài “${title}”.`
            : `Đã lưu “${title}”.`,
        );
      },
    });
  }

  function startAgain(): void {
    if (lesson === undefined) return;
    setBegan(lesson);
    setForm(toForm(lesson));
    setErrors(new Map());
    setIsChanged(false);
    save.reset();
  }

  return (
    <form noValidate onSubmit={submit} className="lesson-editor">
      <TextInput
        label="Tên bài"
        width="100%"
        value={form.title}
        status={errorStatus(errors.get('title'))}
        onChange={(title) => {
          write({ title });
        }}
      />
      <TextInput
        label="Mục tiêu"
        width="100%"
        value={form.goal}
        status={errorStatus(errors.get('goal'))}
        onChange={(goal) => {
          write({ goal });
        }}
      />
      <Rows
        title="Câu mẫu"
        name="câu"
        rows={form.sentences}
        most={8}
        error={errors.get('sentences')}
        empty={emptySentence}
        onChange={(sentences) => {
          write({ sentences });
        }}
      >
        {(sentence, index, change) => (
          <>
            <TextInput
              label={`Câu ${String(index + 1)}, tiếng Anh`}
              isLabelHidden
              placeholder="Tiếng Anh"
              width="100%"
              value={sentence.english}
              status={errorStatus(
                errors.get(`sentences.${String(index)}.english`),
              )}
              onChange={(english) => {
                change({ ...sentence, english });
              }}
            />
            <TextInput
              label={`Câu ${String(index + 1)}, nghĩa`}
              isLabelHidden
              placeholder="Nghĩa"
              width="100%"
              value={sentence.meaning}
              status={errorStatus(
                errors.get(`sentences.${String(index)}.meaning`),
              )}
              onChange={(meaning) => {
                change({ ...sentence, meaning });
              }}
            />
            {(sentence.stored?.lessonCount ?? 1) > 1 && (
              <div className="editor-row-note">
                {isSharedChange(sentence) ? (
                  <CheckboxInput
                    label={`Chỉ sửa câu ${String(index + 1)} ở bài này`}
                    description={`Bỏ trống thì ${String(sentence.stored?.lessonCount)} bài dùng câu này đều đổi theo.`}
                    value={sentence.isForThisLesson}
                    onChange={(isForThisLesson) => {
                      change({ ...sentence, isForThisLesson });
                    }}
                  />
                ) : (
                  <Text as="p" type="supporting" color="secondary">
                    {`Câu này đang dùng ở ${String(sentence.stored?.lessonCount)} bài.`}
                  </Text>
                )}
              </div>
            )}
          </>
        )}
      </Rows>
      <Rows
        title="Nhiệm vụ"
        name="nhiệm vụ"
        rows={form.tasks}
        most={3}
        error={errors.get('tasks')}
        empty={emptyTask}
        onChange={(tasks) => {
          write({ tasks });
        }}
      >
        {(task, index, change) => (
          <TextInput
            label={`Nhiệm vụ ${String(index + 1)}`}
            isLabelHidden
            width="100%"
            value={task.text}
            status={errorStatus(errors.get(`tasks.${String(index)}`))}
            onChange={(text) => {
              change({ ...task, text });
            }}
          />
        )}
      </Rows>
      {form.kind === 'role_play' && (
        <>
          <TextInput
            label="Vai của gia sư, bằng tiếng Anh"
            width="100%"
            value={form.character}
            status={errorStatus(errors.get('role.character'))}
            onChange={(character) => {
              write({ character });
            }}
          />
          <TextArea
            label="Bối cảnh, bằng tiếng Anh"
            width="100%"
            rows={2}
            value={form.scene}
            status={errorStatus(errors.get('role.scene'))}
            onChange={(scene) => {
              write({ scene });
            }}
          />
        </>
      )}
      {began !== undefined && (
        <CheckboxInput
          label="Giáo viên đã duyệt"
          value={form.isReviewed}
          onChange={(isReviewed) => {
            write({ isReviewed });
          }}
        />
      )}
      {errors.size > 0 && (
        <Banner
          status="error"
          role="alert"
          title="Chưa lưu được: còn chỗ cần sửa ở trên."
        />
      )}
      {save.error !== null && (
        <Banner
          status="error"
          role="alert"
          title={failureText(save.error, {
            404: 'Mục này không còn nữa.',
            409: 'Bài này vừa được người khác sửa. Tải bản mới rồi sửa tiếp; phần bạn vừa viết sẽ mất.',
          })}
          endContent={
            isOutdated && (
              <Button label="Tải bản mới" size="sm" onClick={startAgain} />
            )
          }
        />
      )}
      <HStack gap={2} wrap="wrap">
        <Button
          label={saveLabel(began)}
          type="submit"
          variant="primary"
          isLoading={save.isPending}
          isDisabled={isOutdated}
        />
        <Button
          label={isChanged ? 'Bỏ thay đổi' : 'Đóng'}
          variant="ghost"
          onClick={() => {
            onClose();
          }}
        />
      </HStack>
    </form>
  );
}

/** A list whose lines can be moved, removed and added. */
function Rows<Fields extends object>({
  title,
  name,
  rows,
  most,
  error,
  empty,
  onChange,
  children,
}: {
  readonly title: string;
  /** What one line is called. */
  readonly name: string;
  readonly rows: readonly Row<Fields>[];
  /** The most lines there can be. */
  readonly most: number;
  readonly error: string | undefined;
  readonly empty: () => Row<Fields>;
  readonly onChange: (rows: readonly Row<Fields>[]) => void;
  readonly children: (
    row: Row<Fields>,
    index: number,
    change: (row: Row<Fields>) => void,
  ) => ReactNode;
}) {
  return (
    <fieldset className="editor-rows">
      <legend>
        <Heading level={4}>{title}</Heading>
      </legend>
      <ol>
        {rows.map((row, index) => {
          const number = String(index + 1);
          return (
            <li key={row.key}>
              <div className="editor-row">
                <div className="editor-row-fields">
                  {children(row, index, (changed) => {
                    onChange(rows.with(index, changed));
                  })}
                </div>
                <div className="editor-row-actions">
                  <Button
                    label={`Đưa ${name} ${number} lên`}
                    size="sm"
                    variant="ghost"
                    isDisabled={index === 0}
                    onClick={() => {
                      onChange(movedAt(rows, index, -1));
                    }}
                  >
                    ↑
                  </Button>
                  <Button
                    label={`Đưa ${name} ${number} xuống`}
                    size="sm"
                    variant="ghost"
                    isDisabled={index === rows.length - 1}
                    onClick={() => {
                      onChange(movedAt(rows, index, 1));
                    }}
                  >
                    ↓
                  </Button>
                  <Button
                    label={`Xoá ${name} ${number}`}
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      onChange(rows.toSpliced(index, 1));
                    }}
                  >
                    ✕
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <Stack gap={2} align="start">
        {error !== undefined && (
          <Text as="p" className="part-error">
            {error}
          </Text>
        )}
        {rows.length < most && (
          <Button
            label={`Thêm ${name}`}
            size="sm"
            onClick={() => {
              onChange([...rows, empty()]);
            }}
          />
        )}
      </Stack>
    </fieldset>
  );
}
