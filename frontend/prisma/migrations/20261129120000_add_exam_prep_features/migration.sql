-- Past-paper bank: the official paper a question was set in.
ALTER TABLE "Question" ADD COLUMN "paperExam" TEXT;
ALTER TABLE "Question" ADD COLUMN "paperYear" INTEGER;
ALTER TABLE "Question" ADD COLUMN "paperSession" TEXT;
CREATE INDEX "Question_paperExam_paperYear_idx" ON "Question"("paperExam", "paperYear");

-- Tests a student builds for themself from the past-paper bank.
ALTER TABLE "Test" ADD COLUMN "studentMade" BOOLEAN NOT NULL DEFAULT false;

-- Why a student got a question wrong, chosen on the review screen.
ALTER TABLE "TestResponse" ADD COLUMN "mistakeType" TEXT;

-- Doubts: the student's photo, and an AI draft the teacher checks before sending.
ALTER TABLE "TeacherQuery" ADD COLUMN "imageUrl" TEXT;
ALTER TABLE "TeacherQuery" ADD COLUMN "aiDraft" TEXT;
ALTER TABLE "TeacherQuery" ADD COLUMN "aiDraftProvider" TEXT;
ALTER TABLE "TeacherQuery" ADD COLUMN "aiDraftedAt" TIMESTAMP(3);
ALTER TABLE "QueryReply" ADD COLUMN "fromAiDraft" BOOLEAN NOT NULL DEFAULT false;

-- Recorded lectures filed by chapter.
ALTER TABLE "LiveClass" ADD COLUMN "chapter" TEXT;
ALTER TABLE "LiveClass" ADD COLUMN "recordingHidden" BOOLEAN NOT NULL DEFAULT false;

-- Marks-to-percentile estimates entered by an admin, with their source.
CREATE TABLE "PercentileTable" (
    "id" TEXT NOT NULL,
    "exam" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "maxMarks" DOUBLE PRECISION NOT NULL,
    "points" JSONB NOT NULL,
    "sourceName" TEXT NOT NULL,
    "sourceUrl" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PercentileTable_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PercentileTable_exam_isActive_idx" ON "PercentileTable"("exam", "isActive");

-- Photos students attach to doubts.
CREATE TABLE "DoubtImage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "bytes" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DoubtImage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DoubtImage_userId_idx" ON "DoubtImage"("userId");
