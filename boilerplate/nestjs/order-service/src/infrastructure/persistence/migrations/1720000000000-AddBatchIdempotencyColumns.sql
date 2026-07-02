-- Migration: Add batch idempotency columns to orders and order_items tables (ADR-03)
-- Run with: npm run typeorm migration:run

-- Add to orders table
ALTER TABLE "orders" 
ADD COLUMN "last_batch_run_id" integer,
ADD COLUMN "last_batch_run_at" TIMESTAMP WITH TIME ZONE;

-- Create index for efficient batch filtering
CREATE INDEX IF NOT EXISTS "idx_orders_last_batch_run" ON "orders"("last_batch_run_id");

-- Add to order_items table
ALTER TABLE "order_items" 
ADD COLUMN "last_batch_run_id" integer,
ADD COLUMN "last_batch_run_at" TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS "idx_order_items_last_batch_run" ON "order_items"("last_batch_run_id");

-- Add comments
COMMENT ON COLUMN "orders"."last_batch_run_id" IS 'ID of the last batch job that processed this order (ADR-03: Batch Idempotency)';
COMMENT ON COLUMN "orders"."last_batch_run_at" IS 'Timestamp when the order was last processed by a batch job';
