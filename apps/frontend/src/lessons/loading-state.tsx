import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';

/** What is said while no lesson is published. */
export const IN_PREPARATION =
  'Nội dung đang được chuẩn bị. Bạn quay lại sau nhé.';

/** What is said before lessons are there, and when they cannot be loaded. */
export function LoadingState({
  isLoading,
  hasFailed,
  retry,
}: {
  readonly isLoading: boolean;
  readonly hasFailed: boolean;
  readonly retry: () => void;
}) {
  if (isLoading) {
    return (
      <div role="status">
        <Text as="p" color="secondary">
          Đang tải bài học…
        </Text>
      </div>
    );
  }
  if (!hasFailed) return null;
  return (
    <Banner
      status="error"
      role="alert"
      title="Không tải được bài học."
      endContent={<Button label="Thử lại" size="sm" onClick={retry} />}
    />
  );
}
