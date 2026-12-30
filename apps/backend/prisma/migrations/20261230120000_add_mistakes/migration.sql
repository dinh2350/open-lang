-- AlterTable
ALTER TABLE "UserLesson" ADD COLUMN     "mistakeGroup" TEXT;

-- AlterTable
ALTER TABLE "LearnerItem" ADD COLUMN     "fromMistake" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Mistake" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "group" TEXT NOT NULL,
    "said" TEXT NOT NULL,
    "english" TEXT NOT NULL,
    "meaning" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL,
    "practisedAt" TIMESTAMP(3),

    CONSTRAINT "Mistake_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Mistake_userId_at_idx" ON "Mistake"("userId", "at");

-- CreateIndex
CREATE INDEX "Mistake_conversationId_idx" ON "Mistake"("conversationId");

-- AddForeignKey
ALTER TABLE "Mistake" ADD CONSTRAINT "Mistake_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Mistake" ADD CONSTRAINT "Mistake_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
