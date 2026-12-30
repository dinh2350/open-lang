/** How many of the lessons are done, and how many a passed test skips. */
export function doneText(done: number, skipped: number, of: number): string {
  const text = `${String(done)}/${String(of)} bài đã xong`;
  return skipped > 0 ? `${text} · ${String(skipped)} bài học vượt` : text;
}
