"""SQLAlchemy model for idempotency keys."""
from datetime import datetime

from sqlalchemy import BigInteger, String, Text, Integer, DateTime, Index
from sqlalchemy.orm import Mapped, mapped_column, DeclarativeBase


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
