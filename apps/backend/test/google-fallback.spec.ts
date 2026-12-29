import { describe, expect, it, vi } from 'vitest';
import { withFallback } from '../src/reports/google-client.js';

const params = {
  model: 'busy-model',
  contents: 'Write the report.',
  config: {
    systemInstruction: 'You are a tutor.',
    httpOptions: { timeout: 60_000, retryOptions: { attempts: 1 } },
  },
};

function clientOf(...answers: (string | undefined | Error)[]) {
  const generateContent = vi.fn();
  for (const answer of answers) {
    if (answer instanceof Error) generateContent.mockRejectedValueOnce(answer);
    else generateContent.mockResolvedValueOnce({ text: answer });
  }
  return {
    client: withFallback({ models: { generateContent } }, 'light-model'),
    generateContent,
  };
}

describe('withFallback', () => {
  it('asks only the chosen model while it answers', async () => {
    const { client, generateContent } = clientOf('{}');

    expect(await client.models.generateContent(params)).toEqual({ text: '{}' });
    expect(generateContent).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['fails', new Error('503 high demand')],
    ['answers nothing', undefined],
  ])(
    'asks the lighter model the same when the chosen one %s',
    async (_, first) => {
      const { client, generateContent } = clientOf(first, '{"a":1}');

      expect(await client.models.generateContent(params)).toEqual({
        text: '{"a":1}',
      });
      expect(generateContent).toHaveBeenLastCalledWith({
        ...params,
        model: 'light-model',
        config: {
          ...params.config,
          httpOptions: { timeout: 40_000, retryOptions: { attempts: 1 } },
        },
      });
    },
  );

  it('keeps both tries within the time the caller allows', async () => {
    const { client, generateContent } = clientOf(new Error('timeout'), '{}');

    await client.models.generateContent(params);

    const timeouts = generateContent.mock.calls.map(
      ([call]) => (call as typeof params).config.httpOptions.timeout,
    );
    expect(timeouts).toEqual([20_000, 40_000]);
  });

  it('fails with the error of the lighter model when both fail', async () => {
    const { client } = clientOf(new Error('first'), new Error('second'));

    await expect(client.models.generateContent(params)).rejects.toThrow(
      'second',
    );
  });
});
