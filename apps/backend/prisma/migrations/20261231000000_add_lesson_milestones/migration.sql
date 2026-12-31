-- CreateEnum
CREATE TYPE "MilestoneKind" AS ENUM ('learned', 'mastered');

-- CreateTable
CREATE TABLE "LessonMilestone" (
    "userId" UUID NOT NULL,
    "lessonId" TEXT NOT NULL,
    "kind" "MilestoneKind" NOT NULL,
    "reachedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LessonMilestone_pkey" PRIMARY KEY ("userId","lessonId","kind")
);

-- AddForeignKey
ALTER TABLE "LessonMilestone" ADD CONSTRAINT "LessonMilestone_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
