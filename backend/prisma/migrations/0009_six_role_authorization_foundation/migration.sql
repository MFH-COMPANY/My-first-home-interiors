-- Additive six-role authorization foundation. No legacy users are reassigned.
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'OWNER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'MANAGER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'VENDOR';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SITE_ENGINEER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'DESIGNER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'CLIENT';

CREATE TABLE "VendorProfile" (
  "id" TEXT NOT NULL, "legalName" TEXT NOT NULL, "contactEmail" TEXT, "phone" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "VendorProfile_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "VendorCompanyMembership" (
  "id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "vendorId" TEXT NOT NULL, "userId" TEXT,
  "status" "MembershipStatus" NOT NULL DEFAULT 'ACTIVE',
  CONSTRAINT "VendorCompanyMembership_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "VendorCompanyMembership_companyId_vendorId_key" ON "VendorCompanyMembership"("companyId", "vendorId");
CREATE INDEX "VendorCompanyMembership_userId_status_idx" ON "VendorCompanyMembership"("userId", "status");
ALTER TABLE "VendorCompanyMembership" ADD CONSTRAINT "VendorCompanyMembership_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VendorCompanyMembership" ADD CONSTRAINT "VendorCompanyMembership_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "VendorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VendorCompanyMembership" ADD CONSTRAINT "VendorCompanyMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "ProjectAssignment" (
  "id" TEXT NOT NULL, "projectId" TEXT NOT NULL, "membershipId" TEXT NOT NULL, "assignedByUserId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjectAssignment_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ProjectAssignment_projectId_membershipId_key" ON "ProjectAssignment"("projectId", "membershipId");
CREATE INDEX "ProjectAssignment_membershipId_idx" ON "ProjectAssignment"("membershipId");
ALTER TABLE "ProjectAssignment" ADD CONSTRAINT "ProjectAssignment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectAssignment" ADD CONSTRAINT "ProjectAssignment_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "StaffMembership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ProcurementRequest" ("id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "projectId" TEXT, "requestedByUserId" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'PENDING', "description" TEXT NOT NULL, "quantity" INTEGER NOT NULL, "approvedByUserId" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "ProcurementRequest_pkey" PRIMARY KEY ("id"));
CREATE TABLE "PurchaseOrder" ("id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "vendorId" TEXT NOT NULL, "projectId" TEXT, "status" TEXT NOT NULL DEFAULT 'DRAFT', "totalCents" INTEGER, "deliveryDueAt" TIMESTAMP(3), CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id"));
CREATE TABLE "SiteReport" ("id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "projectId" TEXT NOT NULL, "authorUserId" TEXT NOT NULL, "reportDate" TIMESTAMP(3) NOT NULL, "content" TEXT NOT NULL, "progressPhotos" JSONB, "receivedQuantities" JSONB, "damagedQuantities" JSONB, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "SiteReport_pkey" PRIMARY KEY ("id"));
CREATE TABLE "WageRecord" ("id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "projectId" TEXT NOT NULL, "submittedByUserId" TEXT NOT NULL, "workerReference" TEXT NOT NULL, "amountCents" INTEGER NOT NULL, "periodStart" TIMESTAMP(3) NOT NULL, "periodEnd" TIMESTAMP(3) NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "WageRecord_pkey" PRIMARY KEY ("id"));
CREATE TABLE "Quotation" ("id" TEXT NOT NULL, "companyId" TEXT NOT NULL, "projectId" TEXT, "createdByUserId" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'DRAFT', "totalCents" INTEGER NOT NULL, "publishedAt" TIMESTAMP(3), "approvedByUserId" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Quotation_pkey" PRIMARY KEY ("id"));
ALTER TABLE "ProcurementRequest" ADD CONSTRAINT "ProcurementRequest_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProcurementRequest" ADD CONSTRAINT "ProcurementRequest_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "VendorProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PurchaseOrder" ADD CONSTRAINT "PurchaseOrder_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "SiteReport" ADD CONSTRAINT "SiteReport_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SiteReport" ADD CONSTRAINT "SiteReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WageRecord" ADD CONSTRAINT "WageRecord_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WageRecord" ADD CONSTRAINT "WageRecord_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "ProcurementRequest_companyId_status_idx" ON "ProcurementRequest"("companyId", "status");
CREATE INDEX "PurchaseOrder_vendorId_status_idx" ON "PurchaseOrder"("vendorId", "status");
CREATE INDEX "SiteReport_companyId_projectId_reportDate_idx" ON "SiteReport"("companyId", "projectId", "reportDate");
CREATE INDEX "WageRecord_companyId_projectId_periodStart_idx" ON "WageRecord"("companyId", "projectId", "periodStart");
CREATE INDEX "Quotation_companyId_status_idx" ON "Quotation"("companyId", "status");
