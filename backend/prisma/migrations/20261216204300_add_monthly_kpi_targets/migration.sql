CREATE TABLE "monthly_kpi_targets" (
    "id" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "monthly_kpi_targets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "monthly_kpi_targets_month_key" ON "monthly_kpi_targets"("month");
