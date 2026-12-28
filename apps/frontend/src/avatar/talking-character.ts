import { TalkingAvatar } from '@interviewflowai/talking-avatar';
import modelUrl from '@interviewflowai/talking-avatar/viseme-model.bin?url';

/**
 * Draws the character at `url` in `container`, following its size. The model
 * that moves the lips with the voice comes from our own site, not from a CDN.
 */
export async function createTalkingCharacter(
  container: HTMLElement,
  url: string,
): Promise<TalkingAvatar> {
  const character = new TalkingAvatar({ container, avatarUrl: url, modelUrl });
  try {
    await character.ready;
  } catch (error) {
    character.dispose();
    throw error;
  }
  return character;
}
