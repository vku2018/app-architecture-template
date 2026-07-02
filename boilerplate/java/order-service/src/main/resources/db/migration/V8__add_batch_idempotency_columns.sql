-- Add last_batch_run_id column to orders table for batch idempotency (ADR-03)
-- This allows batch jobs to track which records were processed by which job run

ALTER TABLE orders 
ADD COLUMN last_batch_run_id BIGINT,
ADD COLUMN last_batch_run_at TIMESTAMP;

-- Add foreign key to batch_jobs table
ALTER TABLE orders
ADD CONSTRAINT fk_orders_last_batch_run
FOREIGN KEY (last_batch_run_id) REFERENCES batch_jobs(id);

-- Index for efficient batch job filtering
CREATE INDEX idx_orders_last_batch_run_id ON orders(last_batch_run_id);

-- Add comment
COMMENT ON COLUMN orders.last_batch_run_id IS 'ID of the last batch job that processed this order (ADR-03: Batch Idempotency)';
COMMENT ON COLUMN orders.last_batch_run_at IS 'Timestamp when the order was last processed by a batch job';

-- Also add to order_items for completeness
ALTER TABLE order_items 
ADD COLUMN last_batch_run_id BIGINT,
ADD COLUMN last_batch_run_at TIMESTAMP;

ALTER TABLE order_items
ADD CONSTRAINT fk_order_items_last_batch_run
FOREIGN KEY (last_batch_run_id) REFERENCES batch_jobs(id);

CREATE INDEX idx_order_items_last_batch_run_id ON order_items(last_batch_run_id);

COMMENT ON COLUMN order_items.last_batch_run_id IS 'ID of the last batch job that processed this order item (ADR-03: Batch Idempotency)';
COMMENT ON COLUMN order_items.last_batch_run_at IS 'Timestamp when the order item was last processed by a batch job';
