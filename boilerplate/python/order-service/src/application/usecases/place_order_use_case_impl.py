from __future__ import annotations

from decimal import Decimal
from typing import List
from uuid import UUID

from application.dtos import CreateOrderCommand, OrderResult
from domain.order import Order, OrderItem
from domain.services.order_placement_service import OrderPlacementService
from infrastructure.persistence.outbox_event_writer import OutboxEventWriter


class PlaceOrderUseCaseImpl:
    """Application use case: maps commands, orchestrates domain service, returns result.

    Follows CQS: this is a Command (mutates state, returns result DTO).
    """

    def __init__(self, placement_service: OrderPlacementService, outbox_writer: OutboxEventWriter):
        self._placement_service = placement_service
        self._outbox_writer = outbox_writer

    def execute(self, command: CreateOrderCommand) -> OrderResult:
        """Execute the place order use case.

        Steps:
        1. Map DTO → domain objects (Domain Item uses Decimal)
        2. Delegate to OrderPlacementService (domain)
        3. Write domain event to outbox (ADR-02: Transactional Outbox Pattern)
        4. Map domain result → application DTO
        """
        items: List[OrderItem] = [
            OrderItem(
                product_id=item.product_id,
                quantity=item.quantity,
                unit_price=item.unit_price,
            )
            for item in command.items
        ]

        saved = self._placement_service.place_order(
            customer_id=command.customer_id,
            items=items,
        )

        # Write domain event to outbox (ADR-02: Transactional Outbox Pattern)
        from domain.events.order_placed import OrderPlacedEvent
        event = OrderPlacedEvent(
            order_id=saved.id.value,
            customer_id=saved.customer_id,
            created_at=saved.created_at,
            total_amount=saved.total_amount(),
        )
        
        self._outbox_writer.persist(
            aggregate_type="Order",
            aggregate_id=str(saved.id.value),
            event_type="OrderPlaced",
            payload={
                "order_id": str(saved.id.value),
                "customer_id": str(saved.customer_id),
                "created_at": saved.created_at.isoformat(),
                "total_amount": str(saved.total_amount()),
                "status": saved.status,
            },
        )

        return OrderResult(
            order_id=saved.id.value,
            status=saved.status,
            created_at=saved.created_at,
        )
