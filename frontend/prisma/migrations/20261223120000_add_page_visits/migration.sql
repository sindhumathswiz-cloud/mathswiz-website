-- Visitor counts for the public pages (admin -> Visitors). No address or cookie is stored; see schema.prisma.
CREATE TABLE "PageVisit" (
    "id" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "entry" BOOLEAN NOT NULL DEFAULT false,
    "referrer" TEXT,
    "country" TEXT,
    "device" TEXT NOT NULL,
    "visitorHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PageVisit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PageVisit_createdAt_idx" ON "PageVisit"("createdAt");
