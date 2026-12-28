-- CreateEnum
CREATE TYPE "ConversationMode" AS ENUM ('lesson', 'review', 'assessment');

-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "mode" "ConversationMode" NOT NULL DEFAULT 'lesson';
