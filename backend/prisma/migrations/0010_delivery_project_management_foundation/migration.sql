CREATE TYPE "DeliveryProjectStatus" AS ENUM ('DRAFT','CONFIRMED','PLANNING','DESIGN_IN_PROGRESS','DESIGN_APPROVED','EXECUTION_IN_PROGRESS','ON_HOLD','QUALITY_CHECK','HANDOVER','COMPLETED','CANCELLED');

ALTER TABLE "Quotation" ADD COLUMN "deliveryProjectId" TEXT;

CREATE TABLE "DeliveryProject" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "projectNumber" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "projectName" TEXT NOT NULL,
  "projectType" TEXT NOT NULL,
  "propertyAddress" TEXT NOT NULL,
  "description" TEXT,
  "acceptedQuotationId" TEXT,
  "projectStatus" "DeliveryProjectStatus" NOT NULL DEFAULT 'DRAFT',
  "startDate" TIMESTAMP(3),
  "estimatedCompletionDate" TIMESTAMP(3),
  "actualCompletionDate" TIMESTAMP(3),
  "createdBy" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DeliveryProject_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "DeliveryProjectAssignment" (
  "id" TEXT NOT NULL,
  "projectId" TEXT NOT NULL,
  "membershipId" TEXT NOT NULL,
  "assignedByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeliveryProjectAssignment_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "ProjectMilestone" ("id" TEXT NOT NULL,"projectId" TEXT NOT NULL,"name" TEXT NOT NULL,"description" TEXT,"dueDate" TIMESTAMP(3),"completedAt" TIMESTAMP(3),"isPublishedToClient" BOOLEAN NOT NULL DEFAULT false,"sortOrder" INTEGER NOT NULL DEFAULT 0,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,CONSTRAINT "ProjectMilestone_pkey" PRIMARY KEY ("id"));
CREATE TABLE "ProjectTask" ("id" TEXT NOT NULL,"projectId" TEXT NOT NULL,"milestoneId" TEXT,"title" TEXT NOT NULL,"description" TEXT,"status" TEXT NOT NULL DEFAULT 'TODO',"assignedMembershipId" TEXT,"dueDate" TIMESTAMP(3),"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,CONSTRAINT "ProjectTask_pkey" PRIMARY KEY ("id"));
CREATE TABLE "ProjectDocument" ("id" TEXT NOT NULL,"projectId" TEXT NOT NULL,"name" TEXT NOT NULL,"storageKey" TEXT NOT NULL,"mimeType" TEXT,"isClientVisible" BOOLEAN NOT NULL DEFAULT false,"uploadedBy" TEXT NOT NULL,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "ProjectDocument_pkey" PRIMARY KEY ("id"));
CREATE TABLE "ProjectActivity" ("id" TEXT NOT NULL,"projectId" TEXT NOT NULL,"actorUserId" TEXT NOT NULL,"action" TEXT NOT NULL,"summary" TEXT NOT NULL,"metadata" JSONB,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "ProjectActivity_pkey" PRIMARY KEY ("id"));
CREATE TABLE "ProjectProgressUpdate" ("id" TEXT NOT NULL,"projectId" TEXT NOT NULL,"authorUserId" TEXT NOT NULL,"summary" TEXT NOT NULL,"percentComplete" INTEGER,"isPublishedToClient" BOOLEAN NOT NULL DEFAULT false,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "ProjectProgressUpdate_pkey" PRIMARY KEY ("id"));

CREATE UNIQUE INDEX "Quotation_deliveryProjectId_key" ON "Quotation"("deliveryProjectId");
CREATE UNIQUE INDEX "DeliveryProject_acceptedQuotationId_key" ON "DeliveryProject"("acceptedQuotationId");
CREATE UNIQUE INDEX "DeliveryProject_companyId_projectNumber_key" ON "DeliveryProject"("companyId","projectNumber");
CREATE INDEX "DeliveryProject_companyId_projectStatus_updatedAt_idx" ON "DeliveryProject"("companyId","projectStatus","updatedAt");
CREATE INDEX "DeliveryProject_customerId_projectStatus_idx" ON "DeliveryProject"("customerId","projectStatus");
CREATE UNIQUE INDEX "DeliveryProjectAssignment_projectId_membershipId_key" ON "DeliveryProjectAssignment"("projectId","membershipId");
CREATE INDEX "DeliveryProjectAssignment_membershipId_projectId_idx" ON "DeliveryProjectAssignment"("membershipId","projectId");
CREATE INDEX "ProjectMilestone_projectId_sortOrder_idx" ON "ProjectMilestone"("projectId","sortOrder");
CREATE INDEX "ProjectTask_projectId_status_idx" ON "ProjectTask"("projectId","status");
CREATE INDEX "ProjectTask_assignedMembershipId_status_idx" ON "ProjectTask"("assignedMembershipId","status");
CREATE INDEX "ProjectDocument_projectId_isClientVisible_createdAt_idx" ON "ProjectDocument"("projectId","isClientVisible","createdAt");
CREATE INDEX "ProjectActivity_projectId_createdAt_idx" ON "ProjectActivity"("projectId","createdAt");
CREATE INDEX "ProjectProgressUpdate_projectId_isPublishedToClient_createdAt_idx" ON "ProjectProgressUpdate"("projectId","isPublishedToClient","createdAt");

ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_deliveryProjectId_fkey" FOREIGN KEY ("deliveryProjectId") REFERENCES "DeliveryProject"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DeliveryProject" ADD CONSTRAINT "DeliveryProject_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeliveryProject" ADD CONSTRAINT "DeliveryProject_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DeliveryProject" ADD CONSTRAINT "DeliveryProject_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DeliveryProject" ADD CONSTRAINT "DeliveryProject_acceptedQuotationId_fkey" FOREIGN KEY ("acceptedQuotationId") REFERENCES "Quotation"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DeliveryProjectAssignment" ADD CONSTRAINT "DeliveryProjectAssignment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DeliveryProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeliveryProjectAssignment" ADD CONSTRAINT "DeliveryProjectAssignment_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "StaffMembership"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeliveryProjectAssignment" ADD CONSTRAINT "DeliveryProjectAssignment_assignedByUserId_fkey" FOREIGN KEY ("assignedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProjectMilestone" ADD CONSTRAINT "ProjectMilestone_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DeliveryProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectTask" ADD CONSTRAINT "ProjectTask_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DeliveryProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectTask" ADD CONSTRAINT "ProjectTask_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "ProjectMilestone"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProjectTask" ADD CONSTRAINT "ProjectTask_assignedMembershipId_fkey" FOREIGN KEY ("assignedMembershipId") REFERENCES "StaffMembership"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProjectDocument" ADD CONSTRAINT "ProjectDocument_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DeliveryProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectDocument" ADD CONSTRAINT "ProjectDocument_uploadedBy_fkey" FOREIGN KEY ("uploadedBy") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProjectActivity" ADD CONSTRAINT "ProjectActivity_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DeliveryProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectActivity" ADD CONSTRAINT "ProjectActivity_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProjectProgressUpdate" ADD CONSTRAINT "ProjectProgressUpdate_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "DeliveryProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectProgressUpdate" ADD CONSTRAINT "ProjectProgressUpdate_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
