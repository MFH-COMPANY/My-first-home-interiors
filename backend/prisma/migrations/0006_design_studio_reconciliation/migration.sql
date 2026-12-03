-- This is a new forward migration for fresh installations.
-- It is not the missing historical migration
-- 20261125182742_add_design_studio_sessions_and_revisions.
-- The historical migration must not be recreated or checksum-matched here.

ALTER TYPE "JobStatus" ADD VALUE 'PARTIALLY_COMPLETED';
ALTER TYPE "JobStatus" ADD VALUE 'CANCELLED';

ALTER TABLE "RoomAnalysis" ADD COLUMN "sessionId" TEXT;
ALTER TABLE "RoomUpload" ADD COLUMN "sessionId" TEXT;

CREATE TABLE "DesignSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roomType" TEXT NOT NULL,
    "dimensions" JSONB,
    "style" TEXT NOT NULL,
    "budgetCents" INTEGER,
    "colours" JSONB,
    "requirements" TEXT,
    "status" "JobStatus" NOT NULL DEFAULT 'QUEUED',
    "consentAt" TIMESTAMP(3) NOT NULL,
    "confirmedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DesignSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DesignRevision" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "designId" TEXT,
    "prompt" TEXT NOT NULL,
    "status" "JobStatus" NOT NULL DEFAULT 'QUEUED',
    "imageUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DesignRevision_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DesignSession_userId_createdAt_idx" ON "DesignSession"("userId", "createdAt");
CREATE INDEX "DesignRevision_sessionId_createdAt_idx" ON "DesignRevision"("sessionId", "createdAt");

ALTER TABLE "RoomUpload" ADD CONSTRAINT "RoomUpload_sessionId_fkey"
  FOREIGN KEY ("sessionId") REFERENCES "DesignSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RoomAnalysis" ADD CONSTRAINT "RoomAnalysis_sessionId_fkey"
  FOREIGN KEY ("sessionId") REFERENCES "DesignSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DesignSession" ADD CONSTRAINT "DesignSession_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DesignRevision" ADD CONSTRAINT "DesignRevision_sessionId_fkey"
  FOREIGN KEY ("sessionId") REFERENCES "DesignSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DesignRevision" ADD CONSTRAINT "DesignRevision_designId_fkey"
  FOREIGN KEY ("designId") REFERENCES "GeneratedDesign"("id") ON DELETE SET NULL ON UPDATE CASCADE;
