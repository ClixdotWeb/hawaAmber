-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "offerItems" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "freeQty" INTEGER NOT NULL DEFAULT 0;
