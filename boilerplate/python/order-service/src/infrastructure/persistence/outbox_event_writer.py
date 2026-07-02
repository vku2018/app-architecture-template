"""Outbox event writer for transactional event persistence.

Used by application services to write domain events to the outbox table
within the same database transaction as business logic.

ADR-02: Transactional Outbox Pattern
"""
from __future__ import annotations

import json
from typing import Any, Dict, List
from sqlalchemy.orm import Session

from .models import OutboxEventEntity


class OutboxEventWriter:
    """Writes domain events to outbox table transactionally."""
    
    def __init__(self, session: Session):
        self.session = session
    
    def persist(
        self,
        aggregate_type: str,
        aggregate_id: str,
        event_type: str,
        payload: Dict[str, Any],
        correlation_id: str | None = None
    ) -> OutboxEventEntity:
        """Persist a domain event to the outbox table.
        
        Must be called within a transaction.
        
        Args:
            aggregate_type: Type of aggregate (e.g., "Order")
            aggregate_id: ID of the aggregate
            event_type: Type of event (e.g., "OrderPlaced")
            payload: Event payload as dict
            correlation_id: Optional correlation ID for tracing
            
        Returns:
            The persisted outbox event entity
        """
        event = OutboxEventEntity(
            event_type=event_type,
            aggregate_type=aggregate_type,
            aggregate_id=aggregate_id,
            payload=payload,
            correlation_id=correlation_id,
            status="PENDING",
            retry_count=0,
        )
        
        self.session.add(event)
        # Don't commit here - let the use case transaction manage it
        return event
    
    def persist_all(self, events: List[Dict[str, Any]]) -> List[OutboxEventEntity]:
        """Persist multiple domain events atomically.
        
        Must be called within a transaction.
        
        Args:
            events: List of dicts with keys:
                - aggregate_type
                - aggregate_id
                - event_type
                - payload
                - correlation_id (optional)
                
        Returns:
            List of persisted outbox event entities
        """
        entities = []
        for event_data in events:
            entity = OutboxEventEntity(
                event_type=event_data["event_type"],
                aggregate_type=event_data["aggregate_type"],
                aggregate_id=event_data["aggregate_id"],
                payload=event_data["payload"],
                correlation_id=event_data.get("correlation_id"),
                status="PENDING",
                retry_count=0,
            )
            self.session.add(entity)
            entities.append(entity)
        
        return entities
