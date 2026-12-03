-- Additive completion of vendor onboarding, assigned catalogue usage and payment boundaries.
CREATE TYPE "VendorInvitationStatus" AS ENUM ('PENDING','ACCEPTED','EXPIRED','REVOKED');
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING','PROCESSING','SUCCEEDED','FAILED','RETRYING');

ALTER TABLE "CatalogueProduct" ADD COLUMN "style" TEXT;
ALTER TABLE "VendorProfile" ADD COLUMN "businessDocuments" JSONB;
ALTER TABLE "ProcurementRequest" ADD COLUMN "catalogueProductId" TEXT;

CREATE TABLE "VendorInvitation" ("id" TEXT NOT NULL,"companyId" TEXT NOT NULL,"vendorId" TEXT NOT NULL,"email" TEXT NOT NULL,"tokenHash" TEXT NOT NULL,"status" "VendorInvitationStatus" NOT NULL DEFAULT 'PENDING',"expiresAt" TIMESTAMP(3) NOT NULL,"acceptedAt" TIMESTAMP(3),"revokedAt" TIMESTAMP(3),"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "VendorInvitation_pkey" PRIMARY KEY ("id"));
CREATE TABLE "ProjectCatalogueSelection" ("id" TEXT NOT NULL,"projectId" TEXT NOT NULL,"productId" TEXT NOT NULL,"selectedByUserId" TEXT NOT NULL,"quantity" INTEGER NOT NULL DEFAULT 1,"notes" TEXT,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "ProjectCatalogueSelection_pkey" PRIMARY KEY ("id"));
CREATE TABLE "VendorPayment" ("id" TEXT NOT NULL,"companyId" TEXT NOT NULL,"vendorId" TEXT NOT NULL,"provider" TEXT,"providerTransactionRef" TEXT,"idempotencyKey" TEXT NOT NULL,"amountCents" INTEGER NOT NULL,"currency" TEXT NOT NULL DEFAULT 'INR',"status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',"failureCode" TEXT,"failureMessage" TEXT,"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,"updatedAt" TIMESTAMP(3) NOT NULL,CONSTRAINT "VendorPayment_pkey" PRIMARY KEY ("id"));
CREATE TABLE "VendorPaymentWebhookEvent" ("id" TEXT NOT NULL,"paymentId" TEXT,"provider" TEXT NOT NULL,"eventId" TEXT NOT NULL,"signatureVerified" BOOLEAN NOT NULL DEFAULT false,"payload" JSONB NOT NULL,"receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT "VendorPaymentWebhookEvent_pkey" PRIMARY KEY ("id"));

CREATE UNIQUE INDEX "VendorInvitation_tokenHash_key" ON "VendorInvitation"("tokenHash");
CREATE INDEX "VendorInvitation_companyId_email_status_idx" ON "VendorInvitation"("companyId","email","status");
CREATE INDEX "VendorInvitation_expiresAt_status_idx" ON "VendorInvitation"("expiresAt","status");
CREATE UNIQUE INDEX "ProjectCatalogueSelection_projectId_productId_key" ON "ProjectCatalogueSelection"("projectId","productId");
CREATE INDEX "ProjectCatalogueSelection_productId_idx" ON "ProjectCatalogueSelection"("productId");
CREATE UNIQUE INDEX "VendorPayment_companyId_idempotencyKey_key" ON "VendorPayment"("companyId","idempotencyKey");
CREATE INDEX "VendorPayment_vendorId_status_idx" ON "VendorPayment"("vendorId","status");
CREATE UNIQUE INDEX "VendorPaymentWebhookEvent_provider_eventId_key" ON "VendorPaymentWebhookEvent"("provider","eventId");

ALTER TABLE "ProcurementRequest" ADD CONSTRAINT "ProcurementRequest_catalogueProductId_fkey" FOREIGN KEY ("catalogueProductId") REFERENCES "CatalogueProduct"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "VendorInvitation" ADD CONSTRAINT "VendorInvitation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VendorInvitation" ADD CONSTRAINT "VendorInvitation_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "VendorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectCatalogueSelection" ADD CONSTRAINT "ProjectCatalogueSelection_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectCatalogueSelection" ADD CONSTRAINT "ProjectCatalogueSelection_productId_fkey" FOREIGN KEY ("productId") REFERENCES "CatalogueProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VendorPayment" ADD CONSTRAINT "VendorPayment_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "VendorPayment" ADD CONSTRAINT "VendorPayment_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "VendorProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "VendorPaymentWebhookEvent" ADD CONSTRAINT "VendorPaymentWebhookEvent_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "VendorPayment"("id") ON DELETE SET NULL ON UPDATE CASCADE;
