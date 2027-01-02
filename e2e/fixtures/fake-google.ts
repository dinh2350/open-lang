/**
 * Loaded into the backend of the end-to-end tests before its own code: answers
 * its token requests to Google, which no test may reach. The code that
 * tests/google.ts hands out says who the person is.
 */
const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const realFetch = globalThis.fetch;

const encoded = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

globalThis.fetch = (input, init) => {
  const url = input instanceof Request ? input.url : input.toString();
  if (url !== TOKEN_ENDPOINT || !(init?.body instanceof URLSearchParams)) {
    return realFetch(input, init);
  }
  const code = Buffer.from(init.body.get('code') ?? '', 'base64url');
  const person = JSON.parse(code.toString()) as object;
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: 'https://accounts.google.com',
    aud: init.body.get('client_id'),
    iat: now,
    exp: now + 3600,
    email_verified: true,
    ...person,
  };
  return Promise.resolve(
    Response.json({
      access_token: 'e2e',
      token_type: 'Bearer',
      expires_in: 3600,
      id_token: `${encoded({ alg: 'RS256' })}.${encoded(claims)}.c2lnbmF0dXJl`,
    }),
  );
};
