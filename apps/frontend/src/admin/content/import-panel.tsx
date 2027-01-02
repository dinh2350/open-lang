import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { FileInput } from '@astryxdesign/core/FileInput';
import { Heading } from '@astryxdesign/core/Heading';
import { HStack } from '@astryxdesign/core/HStack';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { IMPORT_FILE_BYTES, type ImportResult } from '@open-lang/shared';
import { useId, useState } from 'react';
import type { AuthorizedFetch } from '@/auth/auth-context';
import { ContentError, importFile } from './content-api';
import { useContentChange } from './use-content';

/** A file, and what bringing it in would do or did. */
interface Checked {
  readonly name: string;
  readonly content: unknown;
  readonly result: ImportResult;
}

const refused = (problem: string): ImportResult => ({
  problems: [problem],
  added: { stages: 0, topics: 0, lessons: 0, words: 0 },
  skippedLessons: 0,
});

async function sendFile(
  authorizedFetch: AuthorizedFetch,
  name: string,
  content: unknown,
  isDryRun: boolean,
): Promise<Checked> {
  try {
    const request = { isDryRun, file: content };
    const result = await importFile(authorizedFetch, request);
    return { name, content, result };
  } catch (error) {
    // The other files are still worth a try.
    const isTooLarge = error instanceof ContentError && error.status === 413;
    const problem = isTooLarge
      ? 'File lớn hơn 2 MB.'
      : 'Không gửi được file. Hãy thử lại.';
    return { name, content, result: refused(problem) };
  }
}

async function checkFile(
  authorizedFetch: AuthorizedFetch,
  file: File,
): Promise<Checked> {
  const { name } = file;
  if (file.size > IMPORT_FILE_BYTES) {
    return { name, content: null, result: refused('File lớn hơn 2 MB.') };
  }
  let content: unknown;
  try {
    content = JSON.parse(await file.text());
  } catch {
    return {
      name,
      content: null,
      result: refused('Đây không phải file JSON.'),
    };
  }
  return sendFile(authorizedFetch, name, content, true);
}

const isGood = ({ result }: Checked): boolean => result.problems.length === 0;

function summary({ added, skippedLessons }: ImportResult): string {
  const counts = `${String(added.stages)} chặng, ${String(added.topics)} chủ đề, ${String(added.lessons)} bài, ${String(added.words)} từ`;
  return skippedLessons === 0
    ? `Thêm ${counts}.`
    : `Thêm ${counts}. Bỏ qua ${String(skippedLessons)} bài đã có.`;
}

/**
 * Brings in files of lessons. Each is checked first, and the Admin sees what
 * it would add; only then can they bring them in, as drafts.
 */
export function ImportPanel({ onClose }: { readonly onClose: () => void }) {
  const headingId = useId();
  const [files, setFiles] = useState<File[]>([]);
  // One after the other: two files may add to the same path.
  const check = useContentChange(async (authorizedFetch, chosen: File[]) => {
    const checked: Checked[] = [];
    for (const file of chosen) {
      checked.push(await checkFile(authorizedFetch, file));
    }
    return checked;
  });
  const bringIn = useContentChange(
    async (authorizedFetch, checked: readonly Checked[]) => {
      const broughtIn: Checked[] = [];
      for (const { name, content } of checked) {
        broughtIn.push(await sendFile(authorizedFetch, name, content, false));
      }
      return broughtIn;
    },
  );
  const good = check.data?.filter(isGood) ?? [];
  const isDone = bringIn.data !== undefined;
  const shown = bringIn.data ?? check.data ?? [];

  function choose(chosen: File | File[] | null): void {
    const all = chosen === null ? [] : [chosen].flat();
    setFiles(all);
    bringIn.reset();
    check.reset();
    if (all.length > 0) check.mutate(all);
  }

  return (
    <Stack as="section" className="panel" aria-labelledby={headingId} gap={4}>
      <Stack gap={1}>
        <Heading level={2} id={headingId}>
          Nhập bài từ file
        </Heading>
        <Text as="p" color="secondary">
          Bài nhập vào đều là Nháp và chưa duyệt. Bài đã có thì giữ nguyên, kể
          cả phần bạn đã sửa. Từ vựng hiện với người học khi chủ đề có bài đã
          xuất bản.
        </Text>
      </Stack>
      <FileInput
        label="File bài học"
        description="File JSON, mỗi file tối đa 2 MB. Chọn được nhiều file."
        accept=".json,application/json"
        isMultiple
        mode="input"
        width="100%"
        placeholder="Chọn file"
        value={files}
        isDisabled={check.isPending || bringIn.isPending}
        onChange={choose}
      />
      <div role="status">
        {check.isPending && <Text as="p">Đang kiểm tra file…</Text>}
        {isDone && bringIn.data.every(isGood) && (
          <Text as="p">Đã nhập xong. Bài mới đang là Nháp.</Text>
        )}
      </div>
      {shown.map(({ name, result }) => (
        <Banner
          key={name}
          status={result.problems.length > 0 ? 'error' : 'info'}
          title={name}
          description={
            result.problems.length > 0 ? (
              <ul className="import-problems">
                {result.problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            ) : (
              summary(result)
            )
          }
        />
      ))}
      <HStack gap={2} wrap="wrap">
        {!isDone && good.length > 0 && (
          <Button
            label={`Nhập ${String(good.length)} file`}
            variant="primary"
            isLoading={bringIn.isPending}
            onClick={() => {
              bringIn.mutate(good);
            }}
          />
        )}
        <Button label="Đóng" variant="ghost" onClick={onClose} />
      </HStack>
    </Stack>
  );
}
