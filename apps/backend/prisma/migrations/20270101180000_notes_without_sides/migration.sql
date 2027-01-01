-- AlterTable
ALTER TABLE "Meeting" ALTER COLUMN "language" DROP NOT NULL;

-- AlterTable
ALTER TABLE "MeetingLine" ALTER COLUMN "speaker" DROP NOT NULL;
