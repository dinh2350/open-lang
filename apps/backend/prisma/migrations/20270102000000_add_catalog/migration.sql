-- CreateEnum
CREATE TYPE "PathKind" AS ENUM ('main', 'extra');

-- CreateEnum
CREATE TYPE "LessonKind" AS ENUM ('lesson', 'role_play');

-- CreateEnum
CREATE TYPE "LessonStatus" AS ENUM ('draft', 'published');

-- CreateTable
CREATE TABLE "LearningPath" (
    "id" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "audience" TEXT NOT NULL,
    "kind" "PathKind" NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "LearningPath_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PathStage" (
    "id" UUID NOT NULL,
    "pathId" UUID NOT NULL,
    "importKey" TEXT,
    "title" TEXT NOT NULL,
    "intro" TEXT NOT NULL,
    "support" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "PathStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PathTopic" (
    "id" UUID NOT NULL,
    "stageId" UUID NOT NULL,
    "importKey" TEXT,
    "title" TEXT NOT NULL,
    "reference" TEXT,
    "position" INTEGER NOT NULL,

    CONSTRAINT "PathTopic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CatalogLesson" (
    "id" UUID NOT NULL,
    "topicId" UUID NOT NULL,
    "importKey" TEXT,
    "kind" "LessonKind" NOT NULL,
    "title" TEXT NOT NULL,
    "goal" TEXT NOT NULL,
    "sentences" JSONB NOT NULL,
    "tasks" TEXT[],
    "character" TEXT,
    "scene" TEXT,
    "status" "LessonStatus" NOT NULL DEFAULT 'draft',
    "isReviewed" BOOLEAN NOT NULL DEFAULT false,
    "position" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CatalogLesson_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "LearningPath_slug_key" ON "LearningPath"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "PathStage_pathId_importKey_key" ON "PathStage"("pathId", "importKey");

-- CreateIndex
CREATE UNIQUE INDEX "PathTopic_stageId_importKey_key" ON "PathTopic"("stageId", "importKey");

-- CreateIndex
CREATE UNIQUE INDEX "CatalogLesson_topicId_importKey_key" ON "CatalogLesson"("topicId", "importKey");

-- AddForeignKey
ALTER TABLE "PathStage" ADD CONSTRAINT "PathStage_pathId_fkey" FOREIGN KEY ("pathId") REFERENCES "LearningPath"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PathTopic" ADD CONSTRAINT "PathTopic_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "PathStage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CatalogLesson" ADD CONSTRAINT "CatalogLesson_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "PathTopic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- The lessons and the paths that came with the code are gone, and with them
-- what Users reached there. Conversations stay, without the lesson they were;
-- a lesson written for a User ('mine-…') is theirs and stays named.
DELETE FROM "LessonMilestone";
UPDATE "Conversation" SET "lessonId" = NULL WHERE "lessonId" IS NOT NULL AND "lessonId" NOT LIKE 'mine-%';
UPDATE "User" SET "learningPath" = NULL;
