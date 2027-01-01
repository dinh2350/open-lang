import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { Text } from '@astryxdesign/core/Text';
import type { CatalogLevel, LessonCounts } from '@open-lang/shared';
import { useState } from 'react';
import { orderParts, removePart, setStatus } from './content-api';
import { LEVEL_NAMES, moved, type Part } from './part';
import { type FormTarget, PartForm } from './part-form';
import { failureText, useContentChange } from './use-content';

type Asked = 'publish' | 'hide' | 'remove';

/** How many lessons would come out, and how many no teacher has read. */
function publishText({ lessons, published, reviewed }: LessonCounts): string {
  const unread = lessons - reviewed;
  const drafts = `${String(lessons - published)} bài Nháp sẽ hiện với người học.`;
  return unread === 0
    ? drafts
    : `${drafts} Trong ${String(lessons)} bài của phần này, ${String(unread)} bài chưa có giáo viên duyệt; người học sẽ thấy điều đó.`;
}

function questionOf(asked: Asked, { level, title, counts }: Part) {
  const name = `${LEVEL_NAMES[level]} “${title}”`;
  switch (asked) {
    case 'publish':
      return {
        title: `Xuất bản ${name}?`,
        description: publishText(counts),
        actionLabel: 'Xuất bản',
        actionVariant: 'primary',
      } as const;
    case 'hide':
      return {
        title: `Ẩn ${name}?`,
        description: `${String(counts.published)} bài trở về Nháp, người học không thấy nữa. Tiến độ của họ vẫn giữ.`,
        actionLabel: 'Ẩn',
        actionVariant: 'primary',
      } as const;
    case 'remove':
      return {
        title: `Xoá ${name}?`,
        description: 'Xoá rồi không lấy lại được.',
        actionLabel: 'Xoá hẳn',
        actionVariant: 'destructive',
      } as const;
  }
}

/** Why the backend refuses to do it. */
function refusalsOf(asked: Asked | 'move', level: CatalogLevel) {
  const refusals = { 404: 'Mục này không còn nữa.' };
  if (asked === 'move') {
    return { ...refusals, 409: 'Danh sách vừa thay đổi. Hãy thử lại.' };
  }
  return {
    ...refusals,
    409:
      level === 'lesson'
        ? 'Bài đang xuất bản hoặc đã có người học nên không xoá được. Hãy ẩn bài.'
        : 'Bên trong vẫn còn mục khác nên chưa xoá được.',
  };
}

/**
 * What can be done with a part: change it, add to it, move it among its
 * siblings, publish or hide all its lessons, and delete it. What reaches
 * Members, or cannot be undone, is asked again first.
 */
export function PartMenu({
  part,
  edit,
  add,
}: {
  readonly part: Part;
  /** The form that changes the part; a lesson has an editor of its own. */
  readonly edit?: FormTarget;
  /** The form that adds a part inside it. */
  readonly add?: FormTarget;
}) {
  const { level, id, title, counts, siblings } = part;
  const [asked, setAsked] = useState<Asked | null>(null);
  const [form, setForm] = useState<FormTarget | null>(null);
  const change = useContentChange(
    async (
      authorizedFetch,
      { what, by = 1 }: { what: Asked | 'move'; by?: -1 | 1 },
    ) => {
      if (what === 'move') {
        const ids = moved(siblings, id, by);
        await orderParts(authorizedFetch, { level, ids });
      } else if (what === 'remove') {
        await removePart(authorizedFetch, level, id);
      } else {
        const status = what === 'publish' ? 'published' : 'draft';
        await setStatus(authorizedFetch, { level, id, status });
      }
    },
  );
  const ask = (what: Asked) => () => {
    change.reset();
    setAsked(what);
  };
  const move = (by: -1 | 1) => () => {
    change.mutate({ what: 'move', by });
  };
  const open = (target: FormTarget) => () => {
    setForm(target);
  };
  const isLesson = level === 'lesson';
  const question = asked && questionOf(asked, part);

  return (
    <>
      <MoreMenu
        size="sm"
        label={`Thao tác với ${title}`}
        alignment="end"
        isDisabled={change.isPending}
        items={[
          ...(edit ? [{ label: 'Sửa', onClick: open(edit) }] : []),
          ...(add
            ? [{ label: `Thêm ${LEVEL_NAMES[add.level]}`, onClick: open(add) }]
            : []),
          {
            label: 'Đưa lên',
            isDisabled: siblings[0] === id,
            onClick: move(-1),
          },
          {
            label: 'Đưa xuống',
            isDisabled: siblings.at(-1) === id,
            onClick: move(1),
          },
          ...(isLesson
            ? []
            : [
                {
                  label: 'Xuất bản tất cả',
                  isDisabled: counts.published === counts.lessons,
                  onClick: ask('publish'),
                },
                {
                  label: 'Ẩn tất cả',
                  isDisabled: counts.published === 0,
                  onClick: ask('hide'),
                },
              ]),
          { label: 'Xoá', variant: 'destructive', onClick: ask('remove') },
        ]}
      />
      {change.error !== null && (
        <Text as="p" role="alert" className="part-error">
          {failureText(change.error, refusalsOf(change.variables.what, level))}
        </Text>
      )}
      {asked !== null && question !== null && (
        <AlertDialog
          isOpen
          onOpenChange={() => {
            setAsked(null);
          }}
          cancelLabel="Thôi"
          {...question}
          isActionLoading={change.isPending}
          onAction={() => {
            change.mutate(
              { what: asked },
              {
                onSettled: () => {
                  setAsked(null);
                },
              },
            );
          }}
        />
      )}
      {form !== null && (
        <PartForm
          target={form}
          onClose={() => {
            setForm(null);
          }}
        />
      )}
    </>
  );
}
