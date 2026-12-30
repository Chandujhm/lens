ALTER TABLE "Order"
ADD COLUMN "checkoutRequestKey" TEXT,
ADD COLUMN "shippingAddressSnapshot" JSONB,
ADD COLUMN "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING';

CREATE UNIQUE INDEX "Order_checkoutRequestKey_key"
ON "Order"("checkoutRequestKey");

ALTER TABLE "OrderItem"
ADD COLUMN "variantId" TEXT,
ADD COLUMN "frameSize" TEXT,
ADD COLUMN "imageUrl" TEXT;

CREATE TABLE "OrderStatusHistory" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL,
    "note" TEXT,
    "changedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderStatusHistory_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OrderStatusHistory_orderId_createdAt_idx"
ON "OrderStatusHistory"("orderId", "createdAt");

ALTER TABLE "OrderItem"
ADD CONSTRAINT "OrderItem_variantId_fkey"
FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "OrderStatusHistory"
ADD CONSTRAINT "OrderStatusHistory_orderId_fkey"
FOREIGN KEY ("orderId") REFERENCES "Order"("id")
ON DELETE CASCADE ON UPDATE CASCADE,
ADD CONSTRAINT "OrderStatusHistory_changedByUserId_fkey"
FOREIGN KEY ("changedByUserId") REFERENCES "User"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "OrderStatusHistory" ("id", "orderId", "status", "createdAt")
SELECT 'initial_' || "id", "id", "status", "createdAt"
FROM "Order";
