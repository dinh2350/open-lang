import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Stack } from '@astryxdesign/core/Stack';
import type { UseInfiniteQueryResult } from '@tanstack/react-query';

/** Loads the next page of a list, while there is one. */
export function MoreButton({
  list: {
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  },
}: {
  readonly list: Pick<
    UseInfiniteQueryResult,
    | 'hasNextPage'
    | 'isFetchingNextPage'
    | 'isFetchNextPageError'
    | 'fetchNextPage'
  >;
}) {
  if (!hasNextPage) return null;
  return (
    <Stack gap={2} align="center">
      {isFetchNextPageError && (
        <Banner
          status="error"
          role="alert"
          title="Không tải thêm được. Hãy thử lại."
        />
      )}
      <Button
        label="Xem thêm"
        isLoading={isFetchingNextPage}
        onClick={() => {
          void fetchNextPage();
        }}
      />
    </Stack>
  );
}
