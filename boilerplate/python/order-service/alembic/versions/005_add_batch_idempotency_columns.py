"""Add last_batch_run_id column to orders and order_items tables for batch idempotency (ADR-03).

This migration adds tracking columns that allow batch jobs to:
- Skip already-processed records on restart
- Resume from last successful checkpoint
- Track which batch run processed each record

Revision ID: 005_add_batch_idempotency_columns
Revises: 004_align_outbox_events_schema
Create Date: 2026-07-02 00:00:00.000000

"""
from alembic import op
import sqlalchemy as sa


revision = '005_add_batch_idempotency_columns'
down_revision = '004_align_outbox_events_schema'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add last_batch_run_id and last_batch_run_at to orders table
    op.add_column('orders', 
        sa.Column('last_batch_run_id', sa.BigInteger, nullable=True))
    op.add_column('orders', 
        sa.Column('last_batch_run_at', sa.DateTime, nullable=True))
    
    # Create index for efficient batch filtering
    op.create_index('idx_orders_last_batch_run', 'orders', ['last_batch_run_id'])
    
    # Add foreign key to workflow_executions table (Python uses workflows instead of batch_jobs)
    op.create_foreign_key(
        'fk_orders_last_batch_run',
        'orders', 'workflow_executions',
        ['last_batch_run_id'], ['id']
    )
    
    # Add same columns to order_items for completeness
    op.add_column('order_items', 
        sa.Column('last_batch_run_id', sa.BigInteger, nullable=True))
    op.add_column('order_items', 
        sa.Column('last_batch_run_at', sa.DateTime, nullable=True))
    
    op.create_index('idx_order_items_last_batch_run', 'order_items', ['last_batch_run_id'])
    
    op.create_foreign_key(
        'fk_order_items_last_batch_run',
        'order_items', 'workflow_executions',
        ['last_batch_run_id'], ['id']
    )
    
    # Add comments
    op.execute("COMMENT ON COLUMN orders.last_batch_run_id IS 'ID of last workflow/batch that processed this order (ADR-03)'")
    op.execute("COMMENT ON COLUMN orders.last_batch_run_at IS 'Timestamp when order was last processed by batch job'")


def downgrade() -> None:
    # Drop order_items columns
    op.drop_constraint('fk_order_items_last_batch_run', 'order_items', type_='foreignkey')
    op.drop_index('idx_order_items_last_batch_run', 'order_items')
    op.drop_column('order_items', 'last_batch_run_at')
    op.drop_column('order_items', 'last_batch_run_id')
    
    # Drop orders columns
    op.drop_constraint('fk_orders_last_batch_run', 'orders', type_='foreignkey')
    op.drop_index('idx_orders_last_batch_run', 'orders')
    op.drop_column('orders', 'last_batch_run_at')
    op.drop_column('orders', 'last_batch_run_id')
