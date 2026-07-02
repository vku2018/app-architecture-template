"""Outbox relay worker - background task for publishing outbox events.

Polls pending outbox events and publishes them via the EventPublisher port.
Marks events as SENT after successful publish.
Retries FAILED events up to MAX_RETRIES, then dead-letters them.

ADR-02: Transactional Outbox Pattern
"""
from __future__ import annotations

import asyncio
import logging
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import select

from .models import OutboxEventEntity

if TYPE_CHECKING:
    from domain.ports.event_publisher import EventPublisher
    from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)

MAX_RETRIES = 3
BATCH_SIZE = 100
POLL_INTERVAL_SECONDS = 10


class OutboxRelayWorker:
    """Background worker that polls and publishes outbox events."""
    
    def __init__(
        self,
        session_factory,
        event_publisher: EventPublisher,
    ):
        self.session_factory = session_factory
        self.event_publisher = event_publisher
        self._running = False
    
    async def start(self):
        """Start the outbox relay worker."""
        self._running = True
        logger.info("OutboxRelayWorker started (polling every %ds)", POLL_INTERVAL_SECONDS)
        
        while self._running:
            try:
                await self.process_outbox()
            except Exception as e:
                logger.error("Error processing outbox: %s", e)
            
            await asyncio.sleep(POLL_INTERVAL_SECONDS)
    
    def stop(self):
        """Stop the outbox relay worker."""
        self._running = False
        logger.info("OutboxRelayWorker stopping...")
    
    async def process_outbox(self):
        """Poll outbox and publish pending events."""
        async with self.session_factory() as session:
            try:
                # Find pending events
                pending_stmt = (
                    select(OutboxEventEntity)
                    .where(OutboxEventEntity.status == "PENDING")
                    .order_by(OutboxEventEntity.created_at.asc())
                    .limit(BATCH_SIZE)
                )
                pending_result = await session.execute(pending_stmt)
                pending = pending_result.scalars().all()
                
                # Find failed events that can be retried
                retryable_stmt = (
                    select(OutboxEventEntity)
                    .where(
                        OutboxEventEntity.status == "FAILED",
                        OutboxEventEntity.retry_count < MAX_RETRIES
                    )
                    .order_by(OutboxEventEntity.created_at.asc())
                    .limit(BATCH_SIZE)
                )
                retryable_result = await session.execute(retryable_stmt)
                retryable = retryable_result.scalars().all()
                
                events_to_process = list(pending) + list(retryable)
                
                for event in events_to_process:
                    try:
                        # Publish via event publisher port
                        await self.event_publisher.publish(event.payload)
                        
                        # Mark as sent
                        event.status = "SENT"
                        event.sent_at = datetime.utcnow()
                        
                    except Exception as e:
                        logger.warning(
                            "Failed to publish outbox event %s: %s",
                            event.id, e
                        )
                        
                        # Increment retry count
                        event.retry_count += 1
                        event.error_message = str(e)
                        
                        if event.retry_count >= MAX_RETRIES:
                            # Dead-letter: mark as failed permanently
                            event.status = "FAILED"
                            logger.error(
                                "Event %s moved to dead-letter after %d retries",
                                event.id, MAX_RETRIES
                            )
                
                # Commit all changes
                await session.commit()
                
            except Exception as e:
                logger.error("Error in outbox processing: %s", e)
                await session.rollback()
                raise
