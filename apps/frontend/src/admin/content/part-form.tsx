import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { HStack } from '@astryxdesign/core/HStack';
import { Selector } from '@astryxdesign/core/Selector';
import { Stack } from '@astryxdesign/core/Stack';
import { TextInput } from '@astryxdesign/core/TextInput';
import {
  newPathSchema,
  pathDraftSchema,
  stageDraftSchema,
  topicDraftSchema,
} from '@open-lang/shared';
import { type SyntheticEvent, useState } from 'react';
import type { z } from 'zod';
import type { AuthorizedFetch } from '@/auth/auth-context';
import { addPart, savePart } from './content-api';
import { failureText, useContentChange } from './use-content';

interface Field {
  readonly name: string;
  readonly label: string;
  readonly description?: string;
  readonly options?: readonly {
    readonly value: string;
    readonly label: string;
  }[];
}

/** What is written in a form, by the name of the field. */
type Values = Readonly<Record<string, string>>;

const TITLE: Field = { name: 'title', label: 'Tên' };

const PATH_FIELDS: readonly Field[] = [
  TITLE,
  { name: 'audience', label: 'Dành cho ai' },
  {
    name: 'kind',
    label: 'Loại',
    options: [
      { value: 'main', label: 'Lộ trình chính' },
      { value: 'extra', label: 'Phần học thêm' },
    ],
  },
];

const SLUG: Field = {
  name: 'slug',
  label: 'Mã trong địa chỉ trang',
  description: 'Ví dụ: cong-viec. Không đổi được sau này.',
};

const STAGE_FIELDS: readonly Field[] = [
  TITLE,
  { name: 'intro', label: 'Giới thiệu' },
  {
    name: 'support',
    label: 'Mức',
    options: [
      { value: '1', label: '1: gia sư giảng bằng tiếng Việt' },
      { value: '2', label: '2: tiếng Anh đơn giản, sửa lỗi bằng tiếng Việt' },
      { value: '3', label: '3: chủ yếu tiếng Anh' },
      { value: '4', label: '4: tiếng Anh, tốc độ bình thường' },
    ],
  },
];

const TOPIC_FIELDS: readonly Field[] = [
  TITLE,
  {
    name: 'reference',
    label: 'Theo mục nào của sách (không bắt buộc)',
    description: 'Người học không thấy dòng này.',
  },
];

/** What the form is for: a part that is there, or a new one. */
export type FormTarget = { readonly level: 'path' | 'stage' | 'topic' } & (
  | { readonly id: string; readonly values: Values }
  | {
      /** The part it goes into; empty for a path, which goes into none. */
      readonly parentId: string;
    }
);

const FORM_TITLES = {
  path: { add: 'Thêm lộ trình', edit: 'Sửa lộ trình' },
  stage: { add: 'Thêm chặng', edit: 'Sửa chặng' },
  topic: { add: 'Thêm chủ đề', edit: 'Sửa chủ đề' },
} as const;

const EMPTY: Readonly<Record<FormTarget['level'], Values>> = {
  path: { title: '', audience: '', kind: 'main', slug: '' },
  stage: { title: '', intro: '', support: '1' },
  topic: { title: '', reference: '' },
};

function fieldsOf(target: FormTarget): readonly Field[] {
  if (target.level === 'stage') return STAGE_FIELDS;
  if (target.level === 'topic') return TOPIC_FIELDS;
  return 'id' in target ? PATH_FIELDS : [...PATH_FIELDS, SLUG];
}

/** What saves these values, or what is wrong with them. */
type Read =
  | {
      readonly save: (authorizedFetch: AuthorizedFetch) => Promise<unknown>;
      readonly issues?: undefined;
    }
  | { readonly issues: z.core.$ZodIssue[] };

function readPath(target: FormTarget, values: Values): Read {
  if ('id' in target) {
    const { id } = target;
    const { data: draft, error } = pathDraftSchema.safeParse(values);
    return draft
      ? { save: (send) => savePart(send, { level: 'path', id, draft }) }
      : { issues: error.issues };
  }
  const { data: draft, error } = newPathSchema.safeParse(values);
  return draft
    ? { save: (send) => addPart(send, { level: 'path', draft }) }
    : { issues: error.issues };
}

function readStage(target: FormTarget, values: Values): Read {
  const support = Number(values.support);
  const { data, error } = stageDraftSchema.safeParse({ ...values, support });
  if (!data) return { issues: error.issues };
  const part = { level: 'stage', draft: data } as const;
  return {
    save: (send) =>
      'id' in target
        ? savePart(send, { ...part, id: target.id })
        : addPart(send, { ...part, parentId: target.parentId }),
  };
}

function readTopic(target: FormTarget, values: Values): Read {
  const reference = values.reference.trim();
  const { data, error } = topicDraftSchema.safeParse({
    title: values.title,
    ...(reference !== '' && { reference }),
  });
  if (!data) return { issues: error.issues };
  const part = { level: 'topic', draft: data } as const;
  return {
    save: (send) =>
      'id' in target
        ? savePart(send, { ...part, id: target.id })
        : addPart(send, { ...part, parentId: target.parentId }),
  };
}

const READERS = { path: readPath, stage: readStage, topic: readTopic };

/** The dialog that adds a path, a stage or a topic, or changes what is said of it. */
export function PartForm({
  target,
  onClose,
}: {
  readonly target: FormTarget;
  readonly onClose: () => void;
}) {
  const isThere = 'id' in target;
  const [values, setValues] = useState<Values>(
    isThere ? target.values : EMPTY[target.level],
  );
  const [errors, setErrors] = useState<Values>({});
  const change = useContentChange(
    (
      authorizedFetch,
      save: (authorizedFetch: AuthorizedFetch) => Promise<unknown>,
    ) => save(authorizedFetch),
  );

  function submit(event: SyntheticEvent): void {
    event.preventDefault();
    const read = READERS[target.level](target, values);
    const issues = read.issues ?? [];
    setErrors(
      Object.fromEntries(
        issues.map(({ path, message }) => [String(path[0]), message]),
      ),
    );
    if (read.issues === undefined) {
      change.mutate(read.save, { onSuccess: onClose });
    }
  }

  return (
    <Dialog
      isOpen
      purpose="form"
      width="min(30rem, calc(100vw - 2rem))"
      onOpenChange={onClose}
    >
      <form noValidate onSubmit={submit}>
        <Stack gap={4} padding={5}>
          <DialogHeader
            title={FORM_TITLES[target.level][isThere ? 'edit' : 'add']}
          />
          {fieldsOf(target).map((field) => (
            <FieldInput
              key={field.name}
              field={field}
              value={values[field.name] ?? ''}
              error={errors[field.name]}
              onChange={(value) => {
                setValues((all) => ({ ...all, [field.name]: value }));
              }}
            />
          ))}
          {change.error !== null && (
            <Banner
              status="error"
              role="alert"
              title={failureText(change.error, {
                404: 'Mục này không còn nữa.',
                409: 'Đã có lộ trình dùng mã này.',
              })}
            />
          )}
          <HStack gap={2} justify="end">
            <Button label="Thôi" variant="ghost" onClick={onClose} />
            <Button
              label="Lưu"
              type="submit"
              variant="primary"
              isLoading={change.isPending}
            />
          </HStack>
        </Stack>
      </form>
    </Dialog>
  );
}

function FieldInput({
  field: { label, description, options },
  value,
  error,
  onChange,
}: {
  readonly field: Field;
  readonly value: string;
  readonly error: string | undefined;
  readonly onChange: (value: string) => void;
}) {
  const shared = {
    label,
    description,
    value,
    onChange,
    width: '100%',
    ...(error !== undefined && {
      status: { type: 'error', message: error } as const,
    }),
  };
  return options === undefined ? (
    <TextInput {...shared} />
  ) : (
    <Selector {...shared} options={[...options]} />
  );
}
