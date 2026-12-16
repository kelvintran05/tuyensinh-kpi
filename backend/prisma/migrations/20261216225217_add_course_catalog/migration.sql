-- CreateTable
CREATE TABLE "course_catalog" (
    "id" TEXT NOT NULL,
    "educationType" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "course_catalog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "course_catalog_label_key" ON "course_catalog"("label");

-- CreateIndex
CREATE INDEX "course_catalog_educationType_idx" ON "course_catalog"("educationType");

-- CreateIndex
CREATE INDEX "course_catalog_sortOrder_idx" ON "course_catalog"("sortOrder");
