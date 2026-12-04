import { describe, expect, it } from 'vitest';
import { panelRequestSchema } from '../src/panel.ts';

describe('The setPanel request', () => {
  it.each(['transcript', 'notes', 'closed'])(
    'accepts the panel %s',
    (panel) => {
      expect(panelRequestSchema.parse({ panel })).toEqual({ panel });
    },
  );

  it.each([
    { panel: 'sidebar' },
    { panel: '' },
    { panel: null },
    {},
    'transcript',
  ])('refuses %j, which is not a panel request', (input) => {
    expect(panelRequestSchema.safeParse(input).success).toBe(false);
  });
});
