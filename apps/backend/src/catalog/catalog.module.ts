import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AdminCatalogController } from './admin-catalog.controller.js';
import { AdminCatalogService } from './admin-catalog.service.js';
import { CatalogImporter } from './catalog-importer.js';
import { CatalogController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';

/** The paths and lessons: Members read them, Admins manage them. */
@Module({
  imports: [PrismaModule],
  controllers: [CatalogController, AdminCatalogController],
  providers: [CatalogService, AdminCatalogService, CatalogImporter],
  exports: [CatalogService],
})
export class CatalogModule {}
