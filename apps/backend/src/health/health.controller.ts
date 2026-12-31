import { Controller, Get } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../auth/decorators/public.decorator.js';
import type { BackendEnv } from '../config/env.schema.js';

@Public()
@Controller('health')
export class HealthController {
  constructor(private readonly config: ConfigService<BackendEnv, true>) {}

  /**
   * That the backend is up and, on Render, the commit it runs: the deploy
   * workflow waits for its own.
   */
  @Get()
  check(): { status: 'ok'; commit?: string } {
    const commit = this.config.get('RENDER_GIT_COMMIT', { infer: true });
    return { status: 'ok', ...(commit !== undefined && { commit }) };
  }
}
