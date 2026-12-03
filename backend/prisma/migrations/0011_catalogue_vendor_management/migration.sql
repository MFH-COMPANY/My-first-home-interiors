-- Additive catalogue and vendor management foundation. Existing catalogue rows remain intact.
CREATE TYPE "CatalogueVisibility" AS ENUM ('COMPANY_ONLY','PUBLIC','ARCHIVED');
CREATE TYPE "VendorVerificationStatus" AS ENUM ('PENDING','VERIFIED','REJECTED');
CREATE TYPE "VendorSubmissionStatus" AS ENUM ('PENDING_REVIEW','APPROVED','REJECTED');

ALTER TABLE "CatalogueCategory" DROP CONSTRAINT IF EXISTS "CatalogueCategory_name_key";
ALTER TABLE "CatalogueCategory" DROP CONSTRAINT IF EXISTS "CatalogueCategory_slug_key";
ALTER TABLE "CatalogueCategory" ADD COLUMN "companyId" TEXT;
ALTER TABLE "CatalogueProduct" ADD COLUMN "companyId" TEXT;
ALTER TABLE "CatalogueProduct" ADD COLUMN "subcategory" TEXT;
ALTER TABLE "CatalogueProduct" ADD COLUMN "brand" TEXT;
ALTER TABLE "CatalogueProduct" ADD COLUMN "manufacturer" TEXT;
ALTER TABLE "CatalogueProduct" ADD COLUMN "specifications" JSONB;
ALTER TABLE "CatalogueProduct" ADD COLUMN "dimensionsUnit" TEXT;
ALTER TABLE "CatalogueProduct" ADD COLUMN "taxClassification" TEXT;
ALTER TABLE "CatalogueProduct" ADD COLUMN "stockQuantity" INTEGER;
ALTER TABLE "CatalogueProduct" ADD COLUMN "stockUnit" TEXT;
ALTER TABLE "CatalogueProduct" ADD COLUMN "baseCostCents" INTEGER;
ALTER TABLE "CatalogueProduct" ADD COLUMN "sellingPriceCents" INTEGER;
ALTER TABLE "CatalogueProduct" ADD COLUMN "supplierVendorId" TEXT;
ALTER TABLE "CatalogueProduct" ADD COLUMN "visibility" "CatalogueVisibility" NOT NULL DEFAULT 'COMPANY_ONLY';

ALTER TABLE "VendorProfile" ADD COLUMN "addressLine1" TEXT;
ALTER TABLE "VendorProfile" ADD COLUMN "addressLine2" TEXT;
ALTER TABLE "VendorProfile" ADD COLUMN "city" TEXT;
ALTER TABLE "VendorProfile" ADD COLUMN "state" TEXT;
ALTER TABLE "VendorProfile" ADD COLUMN "postalCode" TEXT;
ALTER TABLE "VendorProfile" ADD COLUMN "country" TEXT DEFAULT 'IN';
ALTER TABLE "VendorProfile" ADD COLUMN "taxId" TEXT;
ALTER TABLE "VendorProfile" ADD COLUMN "registrationId" TEXT;
ALTER TABLE "VendorProfile" ADD COLUMN "verificationStatus" "VendorVerificationStatus" NOT NULL DEFAULT 'PENDING';
ALTER TABLE "VendorProfile" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "VendorCompanyMembership" ADD COLUMN "verificationStatus" "VendorVerificationStatus" NOT NULL DEFAULT 'PENDING';
ALTER TABLE "VendorCompanyMembership" ADD COLUMN "invitedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "VendorCompanyMembership" ADD COLUMN "verifiedAt" TIMESTAMP(3);
ALTER TABLE "VendorCompanyMembership" ADD COLUMN "verifiedByUserId" TEXT;

CREATE TABLE "VendorCategory" ("id" TEXT NOT NULL,"vendorId" TEXT NOT NULL,"categoryId" TEXT NOT NULL,CONSTRAINT "VendorCategory_pkey" PRIMARY KEY ("id"));
CREATE TABLE "VendorProductSubmission" ("id" TEXT NOT NULL,"companyId" TEXT NOT NULL,"vendorId" TEXT NOT NULL,"productId" TEXT,"name" TEXT NOT NULL,"sku" TEXT NOT NULL,"specifications" JSONB,"availability" TEXT,"stockQuantity" INTEGER,"offeredPriceCents" INTEGER,"minimumOrderQuantity" INTEGER,"estimatedDeliveryDays" INTEGER,"status" "VendorSubmissionStatus" NOT NULL DEFAULT 'PENDING_REVIEW',"reviewNote" TEXT,"reviewedAt" TIMESTAMP(3),"reviewedByUserId" TEXT,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,CONSTRAINT "VendorProductSubmission_pkey" PRIMARY KEY ("id"));
CREATE TABLE "VendorProductSubmissionImage" ("id" TEXT NOT NULL,"submissionId" TEXT NOT NULL,"url" TEXT NOT NULL,"altText" TEXT,"sortOrder" INTEGER NOT NULL DEFAULT 0,CONSTRAINT "VendorProductSubmissionImage_pkey" PRIMARY KEY ("id"));
CREATE TABLE "VendorProductPriceChange" ("id" TEXT NOT NULL,"submissionId" TEXT NOT NULL,"oldPriceCents" INTEGER,"newPriceCents" INTEGER,"reason" TEXT,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "VendorProductPriceChange_pkey" PRIMARY KEY ("id"));

CREATE UNIQUE INDEX "CatalogueCategory_companyId_name_key" ON "CatalogueCategory"("companyId","name");
CREATE UNIQUE INDEX "CatalogueCategory_companyId_slug_key" ON "CatalogueCategory"("companyId","slug");
CREATE INDEX "CatalogueCategory_companyId_name_idx" ON "CatalogueCategory"("companyId","name");
CREATE UNIQUE INDEX "CatalogueProduct_companyId_sku_key" ON "CatalogueProduct"("companyId","sku");
CREATE INDEX "CatalogueProduct_companyId_visibility_status_idx" ON "CatalogueProduct"("companyId","visibility","status");
CREATE INDEX "CatalogueProduct_supplierVendorId_idx" ON "CatalogueProduct"("supplierVendorId");
CREATE INDEX "VendorCompanyMembership_companyId_status_verificationStatus_idx" ON "VendorCompanyMembership"("companyId","status","verificationStatus");
CREATE UNIQUE INDEX "VendorCategory_vendorId_categoryId_key" ON "VendorCategory"("vendorId","categoryId");
CREATE INDEX "VendorCategory_categoryId_idx" ON "VendorCategory"("categoryId");
CREATE INDEX "VendorProductSubmission_companyId_status_updatedAt_idx" ON "VendorProductSubmission"("companyId","status","updatedAt");
CREATE INDEX "VendorProductSubmission_vendorId_companyId_status_idx" ON "VendorProductSubmission"("vendorId","companyId","status");
CREATE UNIQUE INDEX "VendorProductSubmission_companyId_vendorId_sku_key" ON "VendorProductSubmission"("companyId","vendorId","sku");
CREATE INDEX "VendorProductSubmissionImage_submissionId_sortOrder_idx" ON "VendorProductSubmissionImage"("submissionId","sortOrder");
CREATE INDEX "VendorProductPriceChange_submissionId_createdAt_idx" ON "VendorProductPriceChange"("submissionId","createdAt");

ALTER TABLE "CatalogueCategory" ADD CONSTRAINT "CatalogueCategory_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CatalogueProduct" ADD CONSTRAINT "CatalogueProduct_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CatalogueProduct" ADD CONSTRAINT "CatalogueProduct_supplierVendorId_fkey" FOREIGN KEY ("supplierVendorId") REFERENCES "VendorProfile"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VendorCategory" ADD CONSTRAINT "VendorCategory_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "VendorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VendorCategory" ADD CONSTRAINT "VendorCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "CatalogueCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VendorProductSubmission" ADD CONSTRAINT "VendorProductSubmission_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VendorProductSubmission" ADD CONSTRAINT "VendorProductSubmission_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "VendorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VendorProductSubmission" ADD CONSTRAINT "VendorProductSubmission_productId_fkey" FOREIGN KEY ("productId") REFERENCES "CatalogueProduct"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VendorProductSubmissionImage" ADD CONSTRAINT "VendorProductSubmissionImage_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "VendorProductSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VendorProductPriceChange" ADD CONSTRAINT "VendorProductPriceChange_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "VendorProductSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;
