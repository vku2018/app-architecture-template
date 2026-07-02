from __future__ import annotations

from decimal import Decimal
from typing import Any, Optional, List
from uuid import UUID

from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError, DBAPIError

from domain.order_id import OrderId
from domain.order import Order
from domain.exceptions import InvalidOrderException
from domain.ports.order_repository import OrderRepository

from infrastructure.persistence.models import OrderEntity, OrderItemEntity, OutboxEventEntity
from infrastructure.persistence.mapper import OrderMapper


class SqlAlchemyOrderRepository(OrderRepository):
    """SQLAlchemy adapter implementing OrderRepository port."""

    def __init__(self, session_factory):
        self._session_factory = session_factory

    def _session(self) -> Session:
        return self._session_factory()

    def save(self, order: Order) -> Order:
        with self._session_factory() as session:
            try:
                existing = session.query(OrderEntity).filter(OrderEntity.id == str(order.id.value)).first()
                if existing:
                    existing.status = order.status
                    existing.customer_id = order.customer_id
                    existing.confirmed_at = order.confirmed_at
                    # Increment version for optimistic locking
                    existing.version = (existing.version or 0) + 1
                    session.commit()
                    session.refresh(existing)
                    return OrderMapper.to_domain(existing)

                entity = OrderMapper.to_entity(order)
                session.add(entity)
                session.flush()

                payload = {
                    "order_id": str(order.id.value),
                    "customer_id": str(order.customer_id),
                    "items": [
                        {
                            "product_id": str(it.product_id),
                            "quantity": it.quantity,
                            "unit_price": str(it.unit_price),
                        }
                        for it in order.items
                    ],
                    "total_amount": str(order.total_amount()),
                    "created_at": order.created_at.isoformat(),
                }
                outbox = OutboxEventEntity(
                    event_type="OrderPlaced",
                    aggregate_id=str(order.id.value),
                    payload=str(payload),
                )
                session.add(outbox)
                session.commit()
                session.refresh(entity)
                return OrderMapper.to_domain(entity)
            except (SQLAlchemyError, DBAPIError) as exc:
                session.rollback()
                raise InvalidOrderException(f"Failed to save order: {exc}")

    def find_by_id(self, order_id: OrderId) -> Order | None:
        with self._session_factory() as session:
            entity = (
                session.query(OrderEntity)
                .filter(OrderEntity.id == str(order_id.value), OrderEntity.deleted_at.is_(None))
                .first()
            )
            return OrderMapper.to_domain(entity) if entity else None

    def find_by_id_including_deleted(self, order_id: OrderId) -> Order | None:
        """Find order including soft-deleted ones (for admin use cases)."""
        with self._session_factory() as session:
            entity = (
                session.query(OrderEntity)
                .filter(OrderEntity.id == str(order_id.value))
                .first()
            )
            return OrderMapper.to_domain(entity) if entity else None

    def find_by_customer_id(self, customer_id: UUID) -> list[Order]:
        with self._session_factory() as session:
            entities = (
                session.query(OrderEntity)
                .filter(OrderEntity.customer_id == str(customer_id), OrderEntity.deleted_at.is_(None))
                .all()
            )
            return [OrderMapper.to_domain(e) for e in entities]

    def count(self, status: Optional[str] = None) -> int:
        with self._session_factory() as session:
            query = session.query(OrderEntity).filter(OrderEntity.deleted_at.is_(None))
            if status:
                query = query.filter(OrderEntity.status == status)
            return query.count()

    def exists(self, order_id: OrderId) -> bool:
        with self._session_factory() as session:
            count = (
                session.query(OrderEntity)
                .filter(OrderEntity.id == str(order_id.value), OrderEntity.deleted_at.is_(None))
                .count()
            )
            return count > 0

    def find_all(
        self,
        status: Optional[str] = None,
        page: int = 0,
        size: int = 20,
        sort_by: str = "created_at",
        direction: str = "DESC"
    ) -> List[Order]:
        """Return paginated orders with optional filtering and sorting."""
        with self._session_factory() as session:
            query = session.query(OrderEntity).filter(OrderEntity.deleted_at.is_(None))

            if status:
                query = query.filter(OrderEntity.status == status)

            # Apply sorting
            if hasattr(OrderEntity, sort_by):
                column = getattr(OrderEntity, sort_by)
                if direction.upper() == "DESC":
                    query = query.order_by(column.desc())
                else:
                    query = query.order_by(column.asc())

            # Apply pagination
            query = query.offset(page * size).limit(size)

            entities = query.all()
            return [OrderMapper.to_domain(e) for e in entities if e]

    def find_all_including_deleted(self) -> list[Order]:
        """Find all orders including soft-deleted ones (for admin use cases)."""
        with self._session_factory() as session:
            entities = session.query(OrderEntity).all()
            return [OrderMapper.to_domain(e) for e in entities if e]

    def soft_delete_by_id(self, order_id: OrderId) -> None:
        """Soft-delete an order by setting deleted_at timestamp."""
        from datetime import datetime, timezone
        with self._session_factory() as session:
            entity = (
                session.query(OrderEntity)
                .filter(OrderEntity.id == str(order_id.value))
                .first()
            )
            if entity:
                entity.deleted_at = datetime.now(timezone.utc)
                session.commit()

    def delete_by_id(self, order_id: OrderId) -> None:
        """Hard-delete an order (use with caution)."""
        with self._session_factory() as session:
            entity = (
                session.query(OrderEntity)
                .filter(OrderEntity.id == str(order_id.value))
                .first()
            )
            if entity:
                session.delete(entity)
                session.commit()
