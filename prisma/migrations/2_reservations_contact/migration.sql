-- Phase 6: reservation tracking/idempotency/UTC window + contact messages.
-- Offline-generated; apply with `npm run db:deploy` after filling .env.local.
ALTER TABLE "Reservation" ADD COLUMN "trackingTokenHash" TEXT;
ALTER TABLE "Reservation" ADD COLUMN "idempotencyKey" TEXT;
ALTER TABLE "Reservation" ADD COLUMN "idempotencyPayloadHash" TEXT;
ALTER TABLE "Reservation" ADD COLUMN "startsAt" TIMESTAMP(3);
ALTER TABLE "Reservation" ADD COLUMN "endsAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "Reservation_trackingTokenHash_key" ON "Reservation"("trackingTokenHash");
CREATE UNIQUE INDEX "Reservation_idempotencyKey_key" ON "Reservation"("idempotencyKey");
CREATE INDEX "Reservation_startsAt_status_idx" ON "Reservation"("startsAt", "status");

CREATE TABLE "ContactMessage" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "subject" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ContactMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ContactMessage_isRead_createdAt_idx" ON "ContactMessage"("isRead", "createdAt");
