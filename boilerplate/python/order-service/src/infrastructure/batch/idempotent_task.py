"""Idempotent batch task utilities for Prefect workflows (ADR-03).

Provides base classes for batch processing with:
- Restart capability from last checkpoint
- Idempotent processing (skip already-processed records)
- Progress tracking and error handling

Usage:
    from infrastructure.batch.idempotent_task import IdempotentBatchTask
    
    class OrderProcessingTask(IdempotentBatchTask):
        async def process_record(self, record: dict, batch_run_id: int) -> None:
            # Your processing logic here
            pass
    
    @flow
    def order_processing_flow():
        task = OrderProcessingTask(session_factory, "orders")
        task.run(batch_run_id=123)
"""
from __future__ import annotations

import asyncio
import logging
from abc import ABC, abstractmethod
from datetime import datetime
from typing import Any, Dict, Generic, List, Optional, TypeVar

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)

T = TypeVar('T')


class IdempotentBatchTask(ABC, Generic[T]):
    """Base class for idempotent batch tasks (ADR-03).
    
    Provides:
    - Automatic skipping of already-processed records
    - Progress tracking
    - Error handling with retry support
    - Checkpoint-based restart capability
    
    Subclasses must implement:
    - fetch_unprocessed_records(): Query unprocessed records
    - process_record(): Business logic for each record
    - get_record_id(): Extract ID from record
    """
    
    def __init__(
        self,
        session_factory,
        table_name: str,
        chunk_size: int = 100,
        max_retries: int = 3,
    ):
        """
        Args:
            session_factory: Async SQLAlchemy session factory
            table_name: Name of the table to process
            chunk_size: Number of records to process per batch
            max_retries: Max retry attempts per record
        """
        self.session_factory = session_factory
        self.table_name = table_name
        self.chunk_size = chunk_size
        self.max_retries = max_retries
        self._processed_count = 0
        self._failed_count = 0
        self._skipped_count = 0
    
    async def run(self, batch_run_id: int) -> Dict[str, int]:
        """Execute the batch task.
        
        Args:
            batch_run_id: Unique identifier for this batch run
            
        Returns:
            Dict with processed, failed, skipped counts
        """
        logger.info("Starting batch task %s (run_id=%s)", self.__class__.__name__, batch_run_id)
        
        try:
            while True:
                # Fetch next chunk of unprocessed records
                records = await self.fetch_unprocessed_records(batch_run_id)
                
                if not records:
                    logger.info("No more unprocessed records")
                    break
                
                # Process chunk
                for record in records:
                    try:
                        await self._process_with_retry(record, batch_run_id)
                        self._processed_count += 1
                    except Exception as e:
                        logger.error("Failed to process record %s: %s", self.get_record_id(record), e)
                        self._failed_count += 1
                
                logger.info(
                    "Chunk complete: processed=%d, failed=%d, skipped=%d",
                    self._processed_count, self._failed_count, self._skipped_count
                )
            
            logger.info(
                "Batch task complete: processed=%d, failed=%d, skipped=%d",
                self._processed_count, self._failed_count, self._skipped_count
            )
            
            return {
                "processed": self._processed_count,
                "failed": self._failed_count,
                "skipped": self._skipped_count,
            }
            
        except Exception as e:
            logger.error("Batch task failed: %s", e)
            raise
    
    async def _process_with_retry(self, record: T, batch_run_id: int) -> None:
        """Process a single record with retry logic."""
        record_id = self.get_record_id(record)
        
        for attempt in range(1, self.max_retries + 1):
            try:
                await self.process_record(record, batch_run_id)
                await self._mark_as_processed(record_id, batch_run_id)
                return
            except Exception as e:
                if attempt == self.max_retries:
                    await self._mark_as_failed(record_id, str(e))
                    raise
                logger.warning("Retry %d/%d for record %s", attempt, self.max_retries, record_id)
                await asyncio.sleep(2 ** attempt)  # Exponential backoff
    
    async def fetch_unprocessed_records(self, batch_run_id: int) -> List[T]:
        """Fetch chunk of unprocessed records.
        
        Queries records where:
        - last_batch_run_id IS NULL (never processed), OR
        - last_batch_run_id != batch_run_id (processed by different run)
        
        Override to add custom filtering (e.g., status='PENDING').
        """
        async with self.session_factory() as session:
            # Dynamic import to avoid circular dependency
            from sqlalchemy import Table, MetaData
            
            # Build query
            table = Table(self.table_name, MetaData(), autoload_with=session.bind)
            stmt = (
                select(table)
                .where(
                    (table.c.last_batch_run_id.is_(None)) |
                    (table.c.last_batch_run_id != batch_run_id)
                )
                .order_by(table.c.id.asc())
                .limit(self.chunk_size)
            )
            
            result = await session.execute(stmt)
            return result.fetchall()
    
    @abstractmethod
    async def process_record(self, record: T, batch_run_id: int) -> None:
        """Process a single record.
        
        Args:
            record: The record to process
            batch_run_id: Current batch run identifier
        """
        pass
    
    @abstractmethod
    def get_record_id(self, record: T) -> Any:
        """Extract the record ID from a record."""
        pass
    
    async def _mark_as_processed(self, record_id: Any, batch_run_id: int) -> None:
        """Mark a record as processed by updating last_batch_run_id."""
        async with self.session_factory() as session:
            table = await self._get_table(session)
            stmt = (
                update(table)
                .where(table.c.id == record_id)
                .values(
                    last_batch_run_id=batch_run_id,
                    last_batch_run_at=datetime.utcnow()
                )
            )
            await session.execute(stmt)
            await session.commit()
    
    async def _mark_as_failed(self, record_id: Any, error: str) -> None:
        """Mark a record as failed (optional - for manual review)."""
        # Implementation depends on your error tracking needs
        logger.error("Record %s marked as failed: %s", record_id, error)
    
    async def _get_table(self, session: AsyncSession):
        """Get SQLAlchemy Table object."""
        from sqlalchemy import Table, MetaData
        return Table(self.table_name, MetaData(), autoload_with=session.bind)
