import {
  type CatalogLesson,
  lessonIdSchema,
  type PathList,
  type PathOutline,
  pathSlugSchema,
  type StageSentences,
  type User,
} from '@open-lang/shared';
import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { CatalogService } from './catalog.service.js';

/** The paths and lessons there are to learn. */
@Controller('catalog')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get('paths')
  async paths(): Promise<PathList> {
    return { paths: await this.catalog.paths() };
  }

  @Get('paths/:slug')
  outline(
    @Param('slug', { schema: pathSlugSchema }) slug: string,
  ): Promise<PathOutline> {
    return this.catalog.outline(slug);
  }

  @Get('stages/:id/sentences')
  sentences(@Param('id', ParseUUIDPipe) id: string): Promise<StageSentences> {
    return this.catalog.stageSentences(id);
  }

  /** A lesson, or the test of a topic; an Admin may read a draft. */
  @Get('lessons/:id')
  async lesson(
    @Param('id', { schema: lessonIdSchema }) id: string,
    @CurrentUser() user: User,
  ): Promise<CatalogLesson> {
    return (await this.catalog.lessonFor(user, id)).lesson;
  }
}
