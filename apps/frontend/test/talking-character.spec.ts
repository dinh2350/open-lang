import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createTalkingCharacter } from '@/avatar/talking-character';

const library = vi.hoisted(() => ({
  options: null as null | Record<string, unknown>,
  ready: Promise.resolve(),
  dispose: vi.fn(),
}));

vi.mock('@interviewflowai/talking-avatar', () => ({
  TalkingAvatar: class {
    readonly ready = library.ready;
    readonly dispose = library.dispose;
    constructor(options: Record<string, unknown>) {
      library.options = options;
    }
  },
}));

beforeEach(() => {
  library.options = null;
  library.ready = Promise.resolve();
  library.dispose.mockReset();
});

describe('createTalkingCharacter', () => {
  it('loads the character and the lip-sync model from our own site', async () => {
    const container = document.createElement('div');

    await createTalkingCharacter(container, '/avatars/woman.glb');

    expect(library.options).toMatchObject({
      container,
      avatarUrl: '/avatars/woman.glb',
    });
    expect(library.options?.modelUrl).toMatch(/viseme-model.*\.bin/);
    expect(library.options?.modelUrl).not.toMatch(/^https?:/);
    expect(library.dispose).not.toHaveBeenCalled();
  });

  it('frees everything when the character cannot be loaded', async () => {
    library.ready = Promise.reject(new Error('404'));

    await expect(
      createTalkingCharacter(document.createElement('div'), '/gone.glb'),
    ).rejects.toThrow('404');

    expect(library.dispose).toHaveBeenCalledOnce();
  });
});
