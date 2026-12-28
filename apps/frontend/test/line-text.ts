import type { Matcher } from '@testing-library/react';

/**
 * Finds a line of the transcript by all it says. The tutor's words are each a
 * button, so no single element holds the text of a line but its paragraph.
 */
export function lineSaying(text: string): Matcher {
  return (_content, element) =>
    element?.tagName === 'P' && element.textContent === text;
}
