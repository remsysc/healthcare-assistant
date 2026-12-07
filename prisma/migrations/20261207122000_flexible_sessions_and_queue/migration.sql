CREATE TYPE "QueuePriority" AS ENUM ('NORMAL', 'PRIORITY', 'URGENT');

DROP INDEX "Appointment_slotId_key";

ALTER TABLE "AvailabilitySlot"
  ADD COLUMN "capacity" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "bookedCount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "allowWalkIns" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "label" TEXT;

UPDATE "AvailabilitySlot"
SET "bookedCount" = 1
WHERE "isBooked" = true;

ALTER TABLE "Appointment"
  ADD COLUMN "priority" "QueuePriority" NOT NULL DEFAULT 'NORMAL',
  ADD COLUMN "queueNumber" INTEGER,
  ADD COLUMN "arrivedAt" TIMESTAMP(3),
  ADD COLUMN "isWalkIn" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "AvailabilitySlot_endTime_isBooked_idx" ON "AvailabilitySlot"("endTime", "isBooked");
CREATE INDEX "Appointment_slotId_idx" ON "Appointment"("slotId");
CREATE INDEX "Appointment_scheduledAt_priority_arrivedAt_idx" ON "Appointment"("scheduledAt", "priority", "arrivedAt");
