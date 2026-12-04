ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "customerId" TEXT,
  ADD COLUMN IF NOT EXISTS "briefId" TEXT,
  ADD COLUMN IF NOT EXISTS "currentVersion" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "acceptedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "withdrawnAt" TIMESTAMP(3);
ALTER TABLE "RoomUpload" ADD COLUMN IF NOT EXISTS "briefId" TEXT;
ALTER TABLE "RoomAnalysis" ADD COLUMN IF NOT EXISTS "briefId" TEXT;
ALTER TABLE "CatalogueProduct" ADD COLUMN IF NOT EXISTS "priceVerifiedAt" TIMESTAMP(3);

CREATE TABLE IF NOT EXISTS "DesignBrief" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "customerId" TEXT NOT NULL,
  "roomType" TEXT NOT NULL,
  "dimensions" JSONB,
  "preferredStyle" TEXT,
  "colourPreferences" JSONB,
  "budgetMinCents" INTEGER,
  "budgetMaxCents" INTEGER,
  "requiredFurniture" JSONB,
  "requiredMaterials" JSONB,
  "specialRequirements" TEXT,
  "location" TEXT,
  "projectDetails" JSONB,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DesignBrief_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "DesignBrief_companyId_customerId_createdAt_idx" ON "DesignBrief"("companyId", "customerId", "createdAt");

CREATE TABLE IF NOT EXISTS "QuotationVersion" (
  "id" TEXT NOT NULL, "quotationId" TEXT NOT NULL, "version" INTEGER NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT', "calculationVersion" TEXT NOT NULL DEFAULT 'v1', "currency" TEXT NOT NULL DEFAULT 'INR',
  "subtotalCents" INTEGER NOT NULL, "labourCents" INTEGER NOT NULL, "installationCents" INTEGER NOT NULL, "transportationCents" INTEGER NOT NULL,
  "taxCents" INTEGER NOT NULL, "contingencyCents" INTEGER NOT NULL, "marginCents" INTEGER NOT NULL, "totalCents" INTEGER NOT NULL,
  "inputs" JSONB NOT NULL, "assumptions" JSONB NOT NULL, "priceStatus" TEXT NOT NULL DEFAULT 'VERIFIED',
  "approvedAt" TIMESTAMP(3), "approvedByUserId" TEXT, "rejectedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuotationVersion_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "QuotationVersion_quotationId_version_key" ON "QuotationVersion"("quotationId", "version");
CREATE INDEX IF NOT EXISTS "QuotationVersion_quotationId_status_idx" ON "QuotationVersion"("quotationId", "status");

CREATE TABLE IF NOT EXISTS "QuotationPackage" (
  "id" TEXT NOT NULL, "versionId" TEXT NOT NULL, "name" TEXT NOT NULL, "description" TEXT NOT NULL,
  "includedServices" JSONB NOT NULL, "exclusions" JSONB NOT NULL, "assumptions" JSONB NOT NULL,
  "subtotalCents" INTEGER NOT NULL, "labourCents" INTEGER NOT NULL, "installationCents" INTEGER NOT NULL, "transportationCents" INTEGER NOT NULL,
  "taxCents" INTEGER NOT NULL, "contingencyCents" INTEGER NOT NULL, "marginCents" INTEGER NOT NULL, "totalCents" INTEGER NOT NULL,
  CONSTRAINT "QuotationPackage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "QuotationPackage_versionId_name_idx" ON "QuotationPackage"("versionId", "name");

CREATE TABLE IF NOT EXISTS "QuotationLine" (
  "id" TEXT NOT NULL, "packageId" TEXT NOT NULL, "productId" TEXT, "description" TEXT NOT NULL, "quantity" INTEGER NOT NULL,
  "unit" TEXT NOT NULL, "unitPriceCents" INTEGER, "wastageBps" INTEGER NOT NULL DEFAULT 0, "extendedCents" INTEGER NOT NULL,
  "priceSource" TEXT, "priceVerifiedAt" TIMESTAMP(3), "assumptions" JSONB,
  CONSTRAINT "QuotationLine_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "QuotationLine_packageId_idx" ON "QuotationLine"("packageId");
CREATE INDEX IF NOT EXISTS "QuotationLine_productId_idx" ON "QuotationLine"("productId");

CREATE TABLE IF NOT EXISTS "QuotationAcceptance" (
  "id" TEXT NOT NULL, "quotationId" TEXT NOT NULL, "versionId" TEXT NOT NULL, "customerId" TEXT NOT NULL,
  "acceptedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuotationAcceptance_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "QuotationAcceptance_quotationId_customerId_key" ON "QuotationAcceptance"("quotationId", "customerId");
CREATE INDEX IF NOT EXISTS "QuotationAcceptance_customerId_acceptedAt_idx" ON "QuotationAcceptance"("customerId", "acceptedAt");
CREATE TABLE IF NOT EXISTS "QuotationReviewEvent" (
  "id" TEXT NOT NULL, "quotationId" TEXT NOT NULL, "actorUserId" TEXT NOT NULL, "action" TEXT NOT NULL, "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "QuotationReviewEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "QuotationReviewEvent_quotationId_createdAt_idx" ON "QuotationReviewEvent"("quotationId", "createdAt");
ALTER TABLE "DeliveryProject" ADD COLUMN IF NOT EXISTS "quotationAcceptanceId" TEXT;
ALTER TABLE "DeliveryProject" ADD COLUMN IF NOT EXISTS "acceptedQuotationSnapshot" JSONB;
CREATE UNIQUE INDEX IF NOT EXISTS "DeliveryProject_quotationAcceptanceId_key" ON "DeliveryProject"("quotationAcceptanceId");

ALTER TABLE "DesignBrief" ADD CONSTRAINT "DesignBrief_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DesignBrief" ADD CONSTRAINT "DesignBrief_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "DesignBrief"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "QuotationVersion" ADD CONSTRAINT "QuotationVersion_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuotationPackage" ADD CONSTRAINT "QuotationPackage_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "QuotationVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuotationLine" ADD CONSTRAINT "QuotationLine_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "QuotationPackage"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "QuotationLine" ADD CONSTRAINT "QuotationLine_productId_fkey" FOREIGN KEY ("productId") REFERENCES "CatalogueProduct"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "QuotationAcceptance" ADD CONSTRAINT "QuotationAcceptance_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "QuotationAcceptance" ADD CONSTRAINT "QuotationAcceptance_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "QuotationVersion"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "QuotationAcceptance" ADD CONSTRAINT "QuotationAcceptance_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "QuotationReviewEvent" ADD CONSTRAINT "QuotationReviewEvent_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "Quotation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeliveryProject" ADD CONSTRAINT "DeliveryProject_quotationAcceptanceId_fkey" FOREIGN KEY ("quotationAcceptanceId") REFERENCES "QuotationAcceptance"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RoomUpload" ADD CONSTRAINT "RoomUpload_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "DesignBrief"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "RoomAnalysis" ADD CONSTRAINT "RoomAnalysis_briefId_fkey" FOREIGN KEY ("briefId") REFERENCES "DesignBrief"("id") ON DELETE CASCADE ON UPDATE CASCADE;
