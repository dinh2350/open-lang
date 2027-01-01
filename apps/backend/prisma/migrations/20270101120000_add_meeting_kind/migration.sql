-- CreateEnum
CREATE TYPE "MeetingKind" AS ENUM ('interpret', 'notes');

-- AlterTable
ALTER TABLE "Meeting" ADD COLUMN     "kind" "MeetingKind" NOT NULL DEFAULT 'notes';
