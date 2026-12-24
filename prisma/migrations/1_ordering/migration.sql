-- Phase 5 ordering: idempotency payload hash + coupon discount cap.
ALTER TABLE "Order" ADD COLUMN "idempotencyPayloadHash" TEXT;
ALTER TABLE "Coupon" ADD COLUMN "maxDiscount" DECIMAL(12,2);
