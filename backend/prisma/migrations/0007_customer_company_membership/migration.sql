-- Customer-to-company membership is additive and data-preserving.
-- Existing customer users remain user-owned until an approved backfill assigns them.

CREATE TABLE "CustomerCompanyMembership" (
    "id" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "MembershipStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CustomerCompanyMembership_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CustomerCompanyMembership_companyId_userId_key"
  ON "CustomerCompanyMembership"("companyId", "userId");
CREATE INDEX "CustomerCompanyMembership_userId_status_idx"
  ON "CustomerCompanyMembership"("userId", "status");
CREATE INDEX "CustomerCompanyMembership_companyId_status_idx"
  ON "CustomerCompanyMembership"("companyId", "status");

ALTER TABLE "CustomerCompanyMembership" ADD CONSTRAINT "CustomerCompanyMembership_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerCompanyMembership" ADD CONSTRAINT "CustomerCompanyMembership_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
