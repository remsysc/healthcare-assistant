CREATE TYPE "StockCategory" AS ENUM ('MEDICINE', 'VACCINE');

CREATE TYPE "StockStatus" AS ENUM ('AVAILABLE', 'LIMITED', 'RESTOCKING', 'OUT_OF_STOCK');

CREATE TYPE "AdvisoryCategory" AS ENUM ('IMMUNIZATION', 'MATERNAL_CHILD', 'CLINIC_SCHEDULE', 'PUBLIC_HEALTH');

CREATE TABLE "ClinicStockItem" (
    "id" TEXT NOT NULL,
    "category" "StockCategory" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "StockStatus" NOT NULL DEFAULT 'AVAILABLE',
    "statusNote" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClinicStockItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "HealthAdvisory" (
    "id" TEXT NOT NULL,
    "category" "AdvisoryCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "authorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HealthAdvisory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClinicStockItem_category_isPublished_sortOrder_idx" ON "ClinicStockItem"("category", "isPublished", "sortOrder");

CREATE INDEX "HealthAdvisory_isPublished_sortOrder_updatedAt_idx" ON "HealthAdvisory"("isPublished", "sortOrder", "updatedAt");

ALTER TABLE "ClinicStockItem" ADD CONSTRAINT "ClinicStockItem_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "HealthAdvisory" ADD CONSTRAINT "HealthAdvisory_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
