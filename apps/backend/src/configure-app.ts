import { IMPORT_FILE_BYTES } from '@open-lang/shared';
import { StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { json, type NextFunction, type Request, type Response } from 'express';
import type { BackendEnv } from './config/env.schema.js';
import { API_PREFIX, IMPORT_ROUTE } from './routes.js';

/** What the request around an import file may add to its size. */
const REQUEST_BYTES = 1024;

/** Application-wide settings, shared by `main.ts` and the S1 tests. */
export function configureApp(app: NestExpressApplication): void {
  app.setGlobalPrefix(API_PREFIX);
  app.useGlobalPipes(new StandardSchemaValidationPipe());
  // A file of lessons is larger than what any other route takes. The parser is
  // wrapped, for Nest leaves out its own when it finds one by that name.
  const parseFile = json({ limit: IMPORT_FILE_BYTES + REQUEST_BYTES });
  app.use(IMPORT_ROUTE, (req: Request, res: Response, next: NextFunction) => {
    parseFile(req, res, next);
  });
  // Rate limits count per browser, by the IP that proxies forward in
  // X-Forwarded-For. By default only a proxy on this host, such as the
  // frontend's dev proxy, is trusted with that header; a client elsewhere
  // can't choose its own IP. A hosted backend says how many proxies it has.
  const hops = app
    .get<ConfigService<BackendEnv, true>>(ConfigService)
    .get('TRUST_PROXY_HOPS', { infer: true });
  app.set('trust proxy', hops ?? 'loopback');
}
