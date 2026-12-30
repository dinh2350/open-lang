import { Heading } from '@astryxdesign/core/Heading';
import { Stack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import type { ReactNode } from 'react';
import './page.css';

/**
 * The frame of a page that scrolls: its title, what it is for, and its
 * content, in a column in the middle of the window. A narrow page is for
 * reading or answering, a wide one for a grid of cards.
 */
export function Page({
  title,
  intro,
  width = 'wide',
  children,
}: {
  readonly title: string;
  readonly intro?: string;
  readonly width?: 'narrow' | 'wide';
  readonly children: ReactNode;
}) {
  return (
    <Stack
      as="main"
      className="page"
      gap={8}
      padding={6}
      paddingBlockStart={8}
      width="100%"
      maxWidth={width === 'narrow' ? '42rem' : '64rem'}
      style={{ marginInline: 'auto', boxSizing: 'border-box' }}
    >
      <Stack gap={2}>
        <Heading level={1}>{title}</Heading>
        {intro !== undefined && (
          <Text as="p" color="secondary">
            {intro}
          </Text>
        )}
      </Stack>
      {children}
    </Stack>
  );
}
