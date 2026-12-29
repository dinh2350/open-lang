import { GoogleGenAI } from '@google/genai';
import { Logger } from '@nestjs/common';
import { messageOf } from '../message-of.js';
import type { GoogleClient } from './google-report-model.js';

/** The model asked when the chosen one is too busy: lighter, and quicker. */
const FALLBACK_MODEL = 'gemini-3.5-flash-lite';

/** The part of the caller's time the chosen model gets before the other is asked. */
const FIRST_SHARE = 1 / 3;

type Params = Parameters<GoogleClient['models']['generateContent']>[0];

/** The same request, for another model or with another time to answer. */
function changed(params: Params, model: string, timeout?: number): Params {
  if (timeout === undefined) return { ...params, model };
  return {
    ...params,
    model,
    config: {
      ...params.config,
      httpOptions: { ...params.config?.httpOptions, timeout },
    },
  };
}

/**
 * A client that asks `fallbackModel` the same when the chosen model fails, is
 * too slow or answers nothing. Both tries together take no longer than the
 * timeout the caller gives.
 */
export function withFallback(
  client: GoogleClient,
  fallbackModel: string = FALLBACK_MODEL,
): GoogleClient {
  const logger = new Logger('GoogleClient');
  return {
    models: {
      async generateContent(params) {
        const timeout = params.config?.httpOptions?.timeout;
        const first =
          timeout === undefined ? undefined : Math.round(timeout * FIRST_SHARE);
        try {
          const answer = await client.models.generateContent(
            changed(params, params.model, first),
          );
          if (answer.text) return answer;
          logger.warn(`${params.model} answered nothing.`);
        } catch (error) {
          logger.warn(`${params.model} failed: ${messageOf(error)}`);
        }
        return client.models.generateContent(
          changed(
            params,
            fallbackModel,
            timeout === undefined || first === undefined
              ? undefined
              : timeout - first,
          ),
        );
      },
    },
  };
}

/** The client every Gemini model of the backend is asked through. */
export function createGoogleClient(apiKey: string | undefined): GoogleClient {
  return withFallback(new GoogleGenAI({ apiKey }));
}
