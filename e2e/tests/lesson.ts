import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';
import { roomNameOfNextConversation } from './agent-ingest.ts';
import { registerNewUser } from './users.ts';

/** The Agent has to join the room before the tutor listens. */
export const AGENT_JOIN_TIMEOUT = 30_000;

/**
 * Where a test keeps a screenshot for a human to look at: next to the run's
 * evidence, when E2E_EVIDENCE_DIR (relative to the repository root) is set.
 * `target` is the whole page, or one element of it.
 */
export async function saveScreen(
  target: Page | Locator,
  name: string,
): Promise<void> {
  const evidence = process.env.E2E_EVIDENCE_DIR;
  if (evidence === undefined) {
    return;
  }
  const screens = path.resolve(
    import.meta.dirname,
    '..',
    '..',
    evidence,
    'screens',
  );
  await mkdir(screens, { recursive: true });
  const file = path.join(screens, `${name}.png`);
  await ('goto' in target
    ? target.screenshot({ path: file, fullPage: true })
    : target.screenshot({ path: file }));
}

/** Registers a new User, who is asked first what path suits them, and gives their email. */
export async function registerAndOpenQuestions(page: Page): Promise<string> {
  await page.goto('/');
  const email = await registerNewUser(page);
  await expect(
    page.getByRole('heading', { name: 'Bạn học tiếng Anh để làm gì?' }),
  ).toBeVisible();
  return email;
}

/**
 * Registers a new User, who leaves the questions for later and so follows the
 * path for work, and waits for the start screen. Gives their email.
 */
export async function registerAndOpenStart(page: Page): Promise<string> {
  const email = await registerAndOpenQuestions(page);
  // Leaving the page before the choice is kept would ask again.
  const saved = page.waitForResponse(
    (response) => response.request().method() === 'PATCH' && response.ok(),
  );
  await page.getByRole('button', { name: 'Để sau' }).click();
  await saved;
  await expect(
    page.getByRole('heading', { name: 'Gia sư tiếng Anh của bạn' }),
  ).toBeVisible();
  return email;
}

/** Unfolds a stage or a topic of Lộ trình, by its heading, and gives it. */
export async function unfolded(page: Page, name: string): Promise<Locator> {
  const part = page.getByRole('region', { name, exact: true });
  const fold = part.locator('details').first();
  await expect(fold).toBeVisible();
  if ((await fold.getAttribute('open')) === null) {
    await fold.locator('summary').first().click();
  }
  return part;
}

/** The row of a lesson on Lộ trình, with the topic it is in unfolded. */
export async function shownLesson(
  page: Page,
  topic: string,
  title: string,
): Promise<Locator> {
  return (await unfolded(page, topic)).getByRole('listitem', {
    name: title,
    exact: true,
  });
}

/** Nothing of the page is off to the side of the window. */
export async function expectNoSidewaysScroll(page: Page): Promise<void> {
  const { content, room } = await page.evaluate(() => ({
    content: document.documentElement.scrollWidth,
    room: document.documentElement.clientWidth,
  }));
  expect(content, 'the page width').toBeLessThanOrEqual(room);
}

/** The status line; every Astryx button renders an empty status region too. */
export function statusLine(page: Page): Locator {
  return page.getByRole('status').filter({ hasText: /\S/ });
}

/**
 * Registers a new User, presses Nói chuyện tự do, waits until the tutor
 * listens, and gives the name of the Conversation's room.
 */
export async function startConversation(page: Page): Promise<string> {
  await registerAndOpenStart(page);
  const roomName = roomNameOfNextConversation(page);
  await page.getByRole('button', { name: 'Nói chuyện tự do' }).click();
  await expect(
    statusLine(page).filter({ hasText: 'Gia sư đang nghe bạn nói.' }),
  ).toBeVisible({ timeout: AGENT_JOIN_TIMEOUT });
  return roomName;
}

/** The button of the controls bar that opens and closes the transcript. */
export function transcriptButton(page: Page): Locator {
  return page.getByRole('button', { name: 'Cuộc nói', exact: true });
}

/** The button of the controls bar that opens and closes the Notes; its name may end with the count. */
export function notesButton(page: Page): Locator {
  return page.getByRole('button', { name: /^Ghi chú/ });
}

/**
 * Makes WebGL name a GPU as its renderer, as on a machine with one: headless
 * Chromium draws WebGL in software (SwiftShader), where the Aura stays still.
 * Only `UNMASKED_RENDERER_WEBGL` changes; every other parameter is the real one.
 */
export async function pretendToHaveAGpu(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const UNMASKED_RENDERER_WEBGL = 0x9246;
    for (const context of [
      WebGLRenderingContext,
      WebGL2RenderingContext,
    ] as const) {
      const getParameter = Reflect.get(context.prototype, 'getParameter') as (
        this: WebGLRenderingContextBase,
        parameter: number,
      ) => unknown;
      function withAGpu(
        this: WebGLRenderingContextBase,
        parameter: number,
      ): unknown {
        if (parameter === UNMASKED_RENDERER_WEBGL) {
          return 'Mock Hardware GPU';
        }
        return getParameter.call(this, parameter);
      }
      Object.defineProperty(context.prototype, 'getParameter', {
        configurable: true,
        writable: true,
        value: withAGpu,
      });
    }
  });
}

/** Whether the element shows all of its text, with none of it cut off. */
export async function showsAllItsText(element: Locator): Promise<boolean> {
  return element.evaluate((node) =>
    [node, ...node.querySelectorAll('*')].every(
      (part) =>
        part.scrollWidth <= part.clientWidth + 1 || part.clientWidth === 0,
    ),
  );
}
