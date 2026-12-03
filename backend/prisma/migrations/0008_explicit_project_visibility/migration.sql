-- Explicitly separate global catalogue visibility from company ownership.
-- Legacy NULL companyId values remain UNCLASSIFIED until an owner-approved
-- classification; NULL is never treated as public access.
CREATE TYPE "ProjectVisibility" AS ENUM ('UNCLASSIFIED', 'GLOBAL', 'COMPANY');
ALTER TABLE "Project" ADD COLUMN "visibility" "ProjectVisibility" NOT NULL DEFAULT 'UNCLASSIFIED';
UPDATE "Project" SET "visibility" = 'COMPANY' WHERE "companyId" IS NOT NULL;
