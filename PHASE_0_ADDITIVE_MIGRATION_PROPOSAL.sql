/*
  PROPOSAL ONLY — DO NOT EXECUTE.
  This file is not a Prisma migration and must not be added to migration history.
  Reconcile 20261125182742_add_design_studio_sessions_and_revisions first.

  Design intent:
  - additive and data-preserving;
  - explicit ownership scope, never NULL-as-public;
  - report conflicts before any ownership assignment;
  - no DROP, TRUNCATE, DELETE, or automatic assignment to one company.
*/

-- Proposed transition enum. Exact names/types require review against live evidence.
-- CREATE TYPE "OwnershipScope" AS ENUM ('UNCLASSIFIED', 'COMPANY', 'GLOBAL_PUBLIC');

-- Proposed additive columns. Apply only after catalog/schema reconciliation.
-- ALTER TABLE "Enquiry" ADD COLUMN "companyId" text;
-- ALTER TABLE "ConsultationBooking" ADD COLUMN "companyId" text;
-- ALTER TABLE "CatalogueCategory" ADD COLUMN "ownershipScope" text NOT NULL DEFAULT 'UNCLASSIFIED';
-- ALTER TABLE "CatalogueCategory" ADD COLUMN "companyId" text;
-- ALTER TABLE "CatalogueProduct" ADD COLUMN "ownershipScope" text NOT NULL DEFAULT 'UNCLASSIFIED';
-- ALTER TABLE "CatalogueProduct" ADD COLUMN "companyId" text;
-- ALTER TABLE "KnowledgeDocument" ADD COLUMN "ownershipScope" text NOT NULL DEFAULT 'UNCLASSIFIED';
-- ALTER TABLE "KnowledgeDocument" ADD COLUMN "companyId" text;
-- ALTER TABLE "ChatSession" ADD COLUMN "companyId" text;
-- ALTER TABLE "AuditLog" ADD COLUMN "companyId" text;

-- Proposed conflict report. Run only in an approved transaction after columns exist.
-- BEGIN;
-- SELECT 'enquiry_without_company' AS conflict, count(*) AS rows
-- FROM "Enquiry" WHERE "companyId" IS NULL;
-- SELECT 'booking_without_company' AS conflict, count(*) AS rows
-- FROM "ConsultationBooking" WHERE "companyId" IS NULL;
-- SELECT 'unclassified_catalogue' AS conflict, count(*) AS rows
-- FROM "CatalogueProduct" WHERE "ownershipScope" = 'UNCLASSIFIED';
-- SELECT 'unclassified_knowledge' AS conflict, count(*) AS rows
-- FROM "KnowledgeDocument" WHERE "ownershipScope" = 'UNCLASSIFIED';
-- SELECT 'cross_company_booking_project_candidate' AS conflict, count(*) AS rows
-- FROM "ConsultationBooking" b JOIN "Project" p ON p.id = b."projectId"
-- WHERE b."companyId" IS NOT NULL AND p."companyId" IS NOT NULL
--   AND b."companyId" <> p."companyId";

-- Proposed foreign keys/indexes after orphan/conflict review.
-- ALTER TABLE "Enquiry" ADD CONSTRAINT "Enquiry_companyId_fkey"
--   FOREIGN KEY ("companyId") REFERENCES "Company"(id) NOT VALID;
-- ALTER TABLE "ConsultationBooking" ADD CONSTRAINT "ConsultationBooking_companyId_fkey"
--   FOREIGN KEY ("companyId") REFERENCES "Company"(id) NOT VALID;
-- CREATE INDEX "Enquiry_companyId_status_createdAt_idx" ON "Enquiry"("companyId", "status", "createdAt");
-- CREATE INDEX "ConsultationBooking_companyId_preferredAt_status_idx" ON "ConsultationBooking"("companyId", "preferredAt", "status");
-- CREATE INDEX "CatalogueProduct_companyId_status_idx" ON "CatalogueProduct"("companyId", "status");
-- CREATE INDEX "KnowledgeDocument_companyId_status_idx" ON "KnowledgeDocument"("companyId", "status");

-- No backfill is authorized here. Commit only after every conflict is resolved
-- by an approved ownership mapping; otherwise ROLLBACK the review transaction.
-- ROLLBACK;
