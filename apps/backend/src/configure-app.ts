import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { BackendEnv } from './config/env.schema.js';
import { API_PREFIX } from './routes.js';

/** Application-wide settings, shared by `main.ts` and the S1 tests. */
export function configureApp(app: NestExpressApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  // Rate limits count per browser, by the IP that proxies forward in
  // X-Forwarded-For. By default only a proxy on this host, such as the
  // frontend's dev proxy, is trusted with that header; a client elsewhere
  // can't choose its own IP. A hosted backend says how many proxies it has.
  const hops = app
    .get<ConfigService<BackendEnv, true>>(ConfigService)
    .get('TRUST_PROXY_HOPS', { infer: true });
  app.set('trust proxy', hops ?? 'loopback');
}
