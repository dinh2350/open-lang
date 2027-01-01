-- CreateEnum
CREATE TYPE "MeetingSpeaker" AS ENUM ('me', 'them');

-- CreateTable
CREATE TABLE "Meeting" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "context" TEXT NOT NULL,
    "terms" TEXT NOT NULL,
    "notes" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "minutesStatus" "ReportStatus",
    "minutesStartedAt" TIMESTAMP(3),
    "minutes" JSONB,
    "doneTasks" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "Meeting_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MeetingLine" (
    "meetingId" UUID NOT NULL,
    "id" UUID NOT NULL,
    "speaker" "MeetingSpeaker" NOT NULL,
    "original" TEXT NOT NULL,
    "translated" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MeetingLine_pkey" PRIMARY KEY ("meetingId","id")
);

-- CreateIndex
CREATE INDEX "Meeting_userId_createdAt_idx" ON "Meeting"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MeetingLine" ADD CONSTRAINT "MeetingLine_meetingId_fkey" FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;

