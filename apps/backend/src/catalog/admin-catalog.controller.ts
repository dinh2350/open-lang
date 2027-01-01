import {
  type AdminCatalog,
  type AdminLesson,
  type AdminTopic,
  type CatalogLevel,
  catalogLevelSchema,
  type Created,
  type ImportRequest,
  importRequestSchema,
  type ImportResult,
  type LessonDraft,
  lessonDraftSchema,
  type NewPath,
  newPathSchema,
  type OrderRequest,
  orderRequestSchema,
  type PathDraft,
  pathDraftSchema,
  type SaveLessonRequest,
  saveLessonRequestSchema,
  type SetStatusRequest,
  setStatusRequestSchema,
  type SetStatusResponse,
  type StageDraft,
  stageDraftSchema,
  type TopicDraft,
  topicDraftSchema,
} from '@open-lang/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { AdminOnly } from '../auth/decorators/admin-only.decorator.js';
import { ADMIN_CATALOG_PATH, IMPORT_PATH } from '../routes.js';
import { AdminCatalogService } from './admin-catalog.service.js';
import { CatalogImporter } from './catalog-importer.js';

/** The Admin API for the paths and lessons. Members get `403`. */
@AdminOnly()
@Controller(ADMIN_CATALOG_PATH)
export class AdminCatalogController {
  constructor(
    private readonly catalog: AdminCatalogService,
    private readonly importer: CatalogImporter,
  ) {}

  @Get()
  tree(): Promise<AdminCatalog> {
    return this.catalog.tree();
  }

  @Get('topics/:id')
  topic(@Param('id', ParseUUIDPipe) id: string): Promise<AdminTopic> {
    return this.catalog.topic(id);
  }

  @Post('paths')
  addPath(@Body({ schema: newPathSchema }) path: NewPath): Promise<Created> {
    return this.catalog.addPath(path);
  }

  @Post('paths/:id/stages')
  addStage(
    @Param('id', ParseUUIDPipe) pathId: string,
    @Body({ schema: stageDraftSchema }) stage: StageDraft,
  ): Promise<Created> {
    return this.catalog.addStage(pathId, stage);
  }

  @Post('stages/:id/topics')
  addTopic(
    @Param('id', ParseUUIDPipe) stageId: string,
    @Body({ schema: topicDraftSchema }) topic: TopicDraft,
  ): Promise<Created> {
    return this.catalog.addTopic(stageId, topic);
  }

  @Post('topics/:id/lessons')
  addLesson(
    @Param('id', ParseUUIDPipe) topicId: string,
    @Body({ schema: lessonDraftSchema }) lesson: LessonDraft,
  ): Promise<Created> {
    return this.catalog.addLesson(topicId, lesson);
  }

  @Put('paths/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  savePath(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: pathDraftSchema }) path: PathDraft,
  ): Promise<void> {
    return this.catalog.savePath(id, path);
  }

  @Put('stages/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  saveStage(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: stageDraftSchema }) stage: StageDraft,
  ): Promise<void> {
    return this.catalog.saveStage(id, stage);
  }

  @Put('topics/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  saveTopic(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: topicDraftSchema }) topic: TopicDraft,
  ): Promise<void> {
    return this.catalog.saveTopic(id, topic);
  }

  /** `409` when someone saved the lesson since the Admin read it. */
  @Put('lessons/:id')
  saveLesson(
    @Param('id', ParseUUIDPipe) id: string,
    @Body({ schema: saveLessonRequestSchema }) request: SaveLessonRequest,
  ): Promise<AdminLesson> {
    return this.catalog.saveLesson(id, request);
  }

  @Put('order')
  @HttpCode(HttpStatus.NO_CONTENT)
  order(
    @Body({ schema: orderRequestSchema }) request: OrderRequest,
  ): Promise<void> {
    return this.catalog.order(request);
  }

  /** Publishes or hides every lesson of a part. */
  @Put('status')
  setStatus(
    @Body({ schema: setStatusRequestSchema }) request: SetStatusRequest,
  ): Promise<SetStatusResponse> {
    return this.catalog.setStatus(request);
  }

  /** `409` for a part that is not empty, and a lesson Members have or had. */
  @Delete(':level/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Param('level', { schema: catalogLevelSchema }) level: CatalogLevel,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<void> {
    return this.catalog.remove(level, id);
  }

  /** Brings in a file of lessons, or says what that would do. */
  @Post(IMPORT_PATH)
  @HttpCode(HttpStatus.OK)
  import(
    @Body({ schema: importRequestSchema }) { file, isDryRun }: ImportRequest,
  ): Promise<ImportResult> {
    return this.importer.import(file, isDryRun);
  }
}
