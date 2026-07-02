-- Add version column for optimistic locking
-- Fixes #347: OrderEntity Missing @Version for Optimistic Locking

ALTER TABLE orders 
ADD COLUMN version INTEGER NOT NULL DEFAULT 0;

-- Add version column to order_items for consistency
-- (OrderItemEntity should also have @Version if independently updatable)
ALTER TABLE order_items 
ADD COLUMN version INTEGER NOT NULL DEFAULT 0;
