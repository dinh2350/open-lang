-- CreateEnum
CREATE TYPE "PartOfSpeech" AS ENUM ('noun', 'verb', 'adjective', 'adverb', 'pronoun', 'preposition', 'conjunction', 'determiner', 'number', 'interjection', 'phrase', 'phrasal_verb', 'idiom');

-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "catalogLessonId" UUID,
ADD COLUMN     "durationSeconds" INTEGER,
ADD COLUMN     "measuredAt" TIMESTAMP(3),
ADD COLUMN     "spokenSeconds" INTEGER,
ADD COLUMN     "testTopicId" UUID,
ADD COLUMN     "userLessonId" UUID,
ADD COLUMN     "userTurns" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "LessonAchievement" (
    "userId" UUID NOT NULL,
    "lessonId" UUID NOT NULL,
    "kind" "MilestoneKind" NOT NULL,
    "reachedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LessonAchievement_pkey" PRIMARY KEY ("userId","lessonId","kind")
);

-- CreateTable
CREATE TABLE "TopicTestPass" (
    "userId" UUID NOT NULL,
    "topicId" UUID NOT NULL,
    "passedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TopicTestPass_pkey" PRIMARY KEY ("userId","topicId")
);

-- CreateTable
CREATE TABLE "SaidSentence" (
    "conversationId" UUID NOT NULL,
    "sentenceId" UUID NOT NULL,

    CONSTRAINT "SaidSentence_pkey" PRIMARY KEY ("conversationId","sentenceId")
);

-- CreateTable
CREATE TABLE "Sentence" (
    "id" UUID NOT NULL,
    "english" TEXT NOT NULL,
    "meaning" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sentence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LessonSentence" (
    "lessonId" UUID NOT NULL,
    "sentenceId" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "LessonSentence_pkey" PRIMARY KEY ("lessonId","sentenceId")
);

-- CreateTable
CREATE TABLE "Word" (
    "id" UUID NOT NULL,
    "importKey" TEXT,
    "english" TEXT NOT NULL,
    "partOfSpeech" "PartOfSpeech" NOT NULL,
    "ipa" TEXT,
    "meaning" TEXT NOT NULL,
    "isReviewed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Word_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TopicWord" (
    "topicId" UUID NOT NULL,
    "wordId" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "TopicWord_pkey" PRIMARY KEY ("topicId","wordId")
);

-- CreateTable
CREATE TABLE "WordSentence" (
    "wordId" UUID NOT NULL,
    "sentenceId" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "WordSentence_pkey" PRIMARY KEY ("wordId","sentenceId")
);

-- Each sentence of the lessons, once. Older versions of Postgres have no
-- uuidv7(); these few ids need not sort by time.
INSERT INTO "Sentence" ("id", "english", "meaning", "updatedAt")
SELECT gen_random_uuid(), one.english, one.meaning, CURRENT_TIMESTAMP
FROM (
    SELECT DISTINCT item ->> 'english' AS english, item ->> 'meaning' AS meaning
    FROM "CatalogLesson", jsonb_array_elements("sentences") AS item
) AS one;

INSERT INTO "LessonSentence" ("lessonId", "sentenceId", "position")
SELECT lesson."id", sentence."id", MIN(item.place) - 1
FROM "CatalogLesson" AS lesson
CROSS JOIN LATERAL jsonb_array_elements(lesson."sentences") WITH ORDINALITY AS item (value, place)
JOIN "Sentence" AS sentence
    ON sentence."english" = item.value ->> 'english' AND sentence."meaning" = item.value ->> 'meaning'
GROUP BY lesson."id", sentence."id";

ALTER TABLE "CatalogLesson" DROP COLUMN "sentences";

-- What a Conversation was, by what is still there.
UPDATE "Conversation" AS one SET "catalogLessonId" = lesson."id"
FROM "CatalogLesson" AS lesson WHERE one."lessonId" = lesson."id"::text;
UPDATE "Conversation" AS one SET "testTopicId" = topic."id"
FROM "PathTopic" AS topic WHERE one."lessonId" = 'test-' || topic."id"::text;
UPDATE "Conversation" AS one SET "userLessonId" = lesson."id"
FROM "UserLesson" AS lesson WHERE one."lessonId" = 'mine-' || lesson."id"::text AND one."userId" = lesson."userId";

INSERT INTO "LessonAchievement" ("userId", "lessonId", "kind", "reachedAt")
SELECT reached."userId", lesson."id", reached."kind", reached."reachedAt"
FROM "LessonMilestone" AS reached JOIN "CatalogLesson" AS lesson ON reached."lessonId" = lesson."id"::text;
INSERT INTO "TopicTestPass" ("userId", "topicId", "passedAt")
SELECT reached."userId", topic."id", reached."reachedAt"
FROM "LessonMilestone" AS reached JOIN "PathTopic" AS topic ON reached."lessonId" = 'test-' || topic."id"::text
WHERE reached."kind" = 'mastered';

-- A path that is gone is chosen again.
UPDATE "User" SET "learningPath" = NULL
WHERE "learningPath" IS NOT NULL AND "learningPath" NOT IN (SELECT "slug" FROM "LearningPath");

-- CreateIndex
CREATE INDEX "LessonAchievement_lessonId_idx" ON "LessonAchievement"("lessonId");

-- CreateIndex
CREATE INDEX "TopicTestPass_topicId_idx" ON "TopicTestPass"("topicId");

-- CreateIndex
CREATE INDEX "SaidSentence_sentenceId_idx" ON "SaidSentence"("sentenceId");

-- CreateIndex
CREATE UNIQUE INDEX "Sentence_english_meaning_key" ON "Sentence"("english", "meaning");

-- CreateIndex
CREATE INDEX "LessonSentence_sentenceId_idx" ON "LessonSentence"("sentenceId");

-- CreateIndex
CREATE UNIQUE INDEX "Word_importKey_key" ON "Word"("importKey");

-- CreateIndex
CREATE UNIQUE INDEX "Word_english_partOfSpeech_meaning_key" ON "Word"("english", "partOfSpeech", "meaning");

-- CreateIndex
CREATE INDEX "TopicWord_wordId_idx" ON "TopicWord"("wordId");

-- CreateIndex
CREATE INDEX "WordSentence_sentenceId_idx" ON "WordSentence"("sentenceId");

-- CreateIndex
CREATE INDEX "Conversation_catalogLessonId_idx" ON "Conversation"("catalogLessonId");

-- CreateIndex
CREATE INDEX "Conversation_testTopicId_idx" ON "Conversation"("testTopicId");

-- CreateIndex
CREATE INDEX "Conversation_userLessonId_idx" ON "Conversation"("userLessonId");

-- CreateIndex
CREATE INDEX "User_learningPath_idx" ON "User"("learningPath");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_learningPath_fkey" FOREIGN KEY ("learningPath") REFERENCES "LearningPath"("slug") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonAchievement" ADD CONSTRAINT "LessonAchievement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonAchievement" ADD CONSTRAINT "LessonAchievement_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "CatalogLesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TopicTestPass" ADD CONSTRAINT "TopicTestPass_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TopicTestPass" ADD CONSTRAINT "TopicTestPass_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "PathTopic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_catalogLessonId_fkey" FOREIGN KEY ("catalogLessonId") REFERENCES "CatalogLesson"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_testTopicId_fkey" FOREIGN KEY ("testTopicId") REFERENCES "PathTopic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_userLessonId_fkey" FOREIGN KEY ("userLessonId") REFERENCES "UserLesson"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaidSentence" ADD CONSTRAINT "SaidSentence_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SaidSentence" ADD CONSTRAINT "SaidSentence_sentenceId_fkey" FOREIGN KEY ("sentenceId") REFERENCES "Sentence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonSentence" ADD CONSTRAINT "LessonSentence_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "CatalogLesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonSentence" ADD CONSTRAINT "LessonSentence_sentenceId_fkey" FOREIGN KEY ("sentenceId") REFERENCES "Sentence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TopicWord" ADD CONSTRAINT "TopicWord_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "PathTopic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TopicWord" ADD CONSTRAINT "TopicWord_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WordSentence" ADD CONSTRAINT "WordSentence_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "Word"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WordSentence" ADD CONSTRAINT "WordSentence_sentenceId_fkey" FOREIGN KEY ("sentenceId") REFERENCES "Sentence"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- What the schema file cannot say (docs/database.md).
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_one_lesson_check"
    CHECK (num_nonnulls("catalogLessonId", "testTopicId", "userLessonId") <= 1);
ALTER TABLE "Conversation" ADD CONSTRAINT "Conversation_measures_check"
    CHECK ("durationSeconds" >= 0 AND "userTurns" >= 0 AND "spokenSeconds" >= 0);
ALTER TABLE "PathStage" ADD CONSTRAINT "PathStage_support_check" CHECK ("support" BETWEEN 1 AND 4);
ALTER TABLE "CatalogLesson" ADD CONSTRAINT "CatalogLesson_role_check"
    CHECK (("kind" = 'role_play') = ("character" IS NOT NULL) AND ("character" IS NULL) = ("scene" IS NULL));
ALTER TABLE "Sentence" ADD CONSTRAINT "Sentence_not_empty_check" CHECK ("english" <> '' AND "meaning" <> '');
ALTER TABLE "Word" ADD CONSTRAINT "Word_not_empty_check" CHECK ("english" <> '' AND "meaning" <> '' AND "ipa" <> '');
ALTER TABLE "User" ADD CONSTRAINT "User_email_lowercase_check" CHECK ("email" = lower("email"));
ALTER TABLE "LearnerItem" ADD CONSTRAINT "LearnerItem_counts_check"
    CHECK ("intervalDays" >= 0 AND "correctRecalls" >= 0 AND "lapses" >= 0);
