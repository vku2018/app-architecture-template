"""Concrete batch task for order processing (ADR-03).

Example usage of IdempotentBatchTask for processing orders.
Integrates with Prefect for workflow orchestration.

Usage:
    from infrastructure.batch.order_batch_task import OrderBatchTask
    
    @flow(name="order-processing")
    def process_orders_flow(batch_run_id: int):
        task = OrderBatchTask(async_session_factory)
        return task.run(batch_run_id=batch_run_id)
"""
from __future__ import annotations

import logging
from typing import Any, Dict

from sqlalchemy.ext.asyncio import AsyncSession

from .idempotent_task import IdempotentBatchTask

logger = logging.getLogger(__name__)


class OrderBatchTask(IdempotentBatchTask[Dict]):
    """Batch task for processing orders (ADR-03: Batch Idempotency).
    
    Example: Process all confirmed orders and generate reports.
    - Skips orders already processed by current batch run
    - Restarts from last checkpoint on failure
    - Tracks progress in last_batch_run_id column
    """
    
    def __init__(self, session_factory):
        super().__init__(
            session_factory=session_factory,
            table_name="orders",
            chunk_size=100,
            max_retries=3,
        )
    
    async def process_record(self, record: Dict, batch_run_id: int) -> None:
        """Process a single order.
        
        Example operations:
        - Generate invoice
        - Update inventory
        - Send notifications
        - Aggregate statistics
        
        Args:
            record: Order record from database
            batch_run_id: Current batch run identifier
        """
        order_id = record.id
        logger.info("Processing order %s", order_id)
        
        # TODO: Implement your business logic here
        # Example:
        # await self._generate_invoice(order_id)
        # await self._update_inventory(order_id)
        # await self._send_notification(order_id)
        
        logger.info("Order %s processed successfully", order_id)
    
    def get_record_id(self, record: Dict) -> Any:
        """Extract order ID from record."""
        return record.id
    
    async def fetch_unprocessed_records(self, batch_run_id: int) -> list[Dict]:
        """Fetch unprocessed orders with custom filtering.
        
        Only processes orders with status='CONFIRMED'.
        Override to add domain-specific filters.
        """
        async with self.session_factory() as session:
            from sqlalchemy import Table, MetaData, select
            
            table = Table(self.table_name, MetaData(), autoload_with=session.bind)
            stmt = (
                select(table)
                .where(
                    (
                        (table.c.last_batch_run_id.is_(None)) |
                        (table.c.last_batch_run_id != batch_run_id)
                    )
                    & (table.c.status == 'CONFIRMED')  # Only process confirmed orders
                )
                .order_by(table.c.created_at.asc())
                .limit(self.chunk_size)
            )
            
            result = await session.execute(stmt)
            return [dict(row._mapping) for row in result.fetchall()]
