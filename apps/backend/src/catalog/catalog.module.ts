import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AdminCatalogController } from './admin-catalog.controller.js';
import { AdminCatalogService } from './admin-catalog.service.js';
import { CatalogImporter } from './catalog-importer.js';
import { CatalogController } from './catalog.controller.js';
import { AdminWordsController } from './admin-words.controller.js';
import { AdminWordsService } from './admin-words.service.js';
import { WordsController } from './words.controller.js';
import { WordsService } from './words.service.js';
import { CatalogService } from './catalog.service.js';

/** The paths and lessons: Members read them, Admins manage them. */
@Module({
  imports: [PrismaModule],
  controllers: [
    CatalogController,
    WordsController,
    AdminCatalogController,
    AdminWordsController,
  ],
  providers: [
    CatalogService,
    WordsService,
    AdminCatalogService,
    AdminWordsService,
    CatalogImporter,
  ],
  exports: [CatalogService],
})
export class CatalogModule {}
