import type { Page } from '@playwright/test';

/** An account at the stand-in for Google. */
export interface GoogleAccount {
  readonly sub: string;
  readonly email: string;
  /** The domain of a Google Workspace, whose addresses Google speaks for. */
  readonly hd?: string;
}

/**
 * Puts a page of our own in the place of Google's consent page, with a link
 * for the account. It sends the person back as Google does, with a code that
 * fixtures/fake-google.ts reads on the backend's side.
 */
export async function standInForGoogle(
  page: Page,
  { sub, email, hd }: GoogleAccount,
): Promise<void> {
  // Playwright does not see where a redirect leads, so a page that goes there
  // takes the place of ours.
  await page.route('**/api/auth/social/google', async (route) => {
    const response = await route.fetch({ maxRedirects: 0 });
    const { location = '', ...headers } = response.headers();
    await route.fulfill({
      status: 200,
      headers: { ...headers, 'content-type': 'text/html' },
      body: `<script>location.replace(${JSON.stringify(location)})</script>`,
    });
  });
  await page.route('https://accounts.google.com/**', async (route) => {
    const asked = new URL(route.request().url()).searchParams;
    const code = Buffer.from(
      JSON.stringify({ sub, email, hd, nonce: asked.get('nonce') }),
    ).toString('base64url');
    const back = new URL(asked.get('redirect_uri') ?? '');
    back.search = new URLSearchParams({
      code,
      state: asked.get('state') ?? '',
      iss: 'https://accounts.google.com',
    }).toString();
    await route.fulfill({
      contentType: 'text/html',
      body: `<a href="${back.href.replaceAll('&', '&amp;')}">${email}</a>`,
    });
  });
}
