"""SQLAlchemy model for idempotency keys."""
from datetime import datetime
from typing import Optional
import uuid

from sqlalchemy import BigInteger, String, Text, Integer, DateTime, Index, Boolean
from sqlalchemy.orm import Mapped, mapped_column, DeclarativeBase
from sqlalchemy.dialects.postgresql import JSONB


class Base(DeclarativeBase):
    pass


class IdempotencyKey(Base):
    """SQLAlchemy model for idempotency key storage."""
    
    __tablename__ = 'idempotency_keys'
    
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    idempotency_key: Mapped[str] = mapped_column(String(255), unique=True, nullable=False)
    request_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    response_body: Mapped[str] = mapped_column(Text, nullable=False)
    status_code: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    
    __table_args__ = (
        Index('ix_idempotency_keys_lookup', 'idempotency_key', 'expires_at'),
        Index('ix_idempotency_keys_cleanup', 'expires_at'),
    )
    
    def __repr__(self) -> str:
        return f"<IdempotencyKey(id={self.id}, key={self.idempotency_key!r})>"


class OutboxEventEntity(Base):
    """SQLAlchemy model for outbox events (ADR-02: Transactional Outbox Pattern).
    
    Domain events are written here within the same transaction as business logic.
    A background worker polls and publishes to message broker.
    """
    
    __tablename__ = 'outbox_events'
    
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    event_type: Mapped[str] = mapped_column(String(128), nullable=False)
    aggregate_type: Mapped[str] = mapped_column(String(128), nullable=False)
    aggregate_id: Mapped[str] = mapped_column(String(256), nullable=False)
    payload: Mapped[dict] = mapped_column(JSONB, nullable=False)
    correlation_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="PENDING", nullable=False)
    retry_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    error_message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    sent_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    
    __table_args__ = (
        Index('idx_outbox_status_created', 'status', 'created_at'),
        Index('idx_outbox_correlation', 'correlation_id'),
    )
    
    def __repr__(self) -> str:
        return f"<OutboxEvent(id={self.id}, type={self.event_type}, status={self.status})>"
