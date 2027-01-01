import { Button } from '@astryxdesign/core/Button';
import { useMutation } from '@tanstack/react-query';

/** Copies the text, and says whether it did. */
export function CopyButton({
  label,
  text,
  size,
}: {
  readonly label: string;
  readonly text: string;
  readonly size?: 'sm' | 'md';
}) {
  const copy = useMutation({
    mutationFn: () => navigator.clipboard.writeText(text),
  });
  let said = label;
  if (copy.isSuccess) said = 'Đã chép';
  if (copy.isError) said = 'Không chép được';
  return (
    <Button
      label={said}
      variant="secondary"
      {...(size !== undefined && { size })}
      onClick={() => {
        copy.mutate();
      }}
    />
  );
}
