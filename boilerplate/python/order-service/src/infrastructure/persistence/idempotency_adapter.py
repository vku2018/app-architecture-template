"""SQLAlchemy adapter for idempotency key operations."""
from datetime import datetime
from typing import Optional, List

from sqlalchemy import select, delete
from sqlalchemy.orm import Session

from src.domain.models.idempotency import IdempotencyRecord
from src.domain.ports.idempotency_port import IdempotencyPort
from src.infrastructure.persistence.models import IdempotencyKey


class SqlAlchemyIdempotencyAdapter(IdempotencyPort):
    """SQLAlchemy implementation of idempotency port."""

    def __init__(self, session: Session):
        self.session = session

    def get_cached(self, idempotency_key: str) -> Optional[IdempotencyRecord]:
        """Get cached response if not expired."""
        now = datetime.utcnow()
        stmt = select(IdempotencyKey).where(
            IdempotencyKey.idempotency_key == idempotency_key,
            IdempotencyKey.expires_at > now
        )
        result = self.session.execute(stmt).scalar_one_or_none()
        
        if result is None:
            return None
            
        return IdempotencyRecord(
            idempotency_key=result.idempotency_key,
            request_hash=result.request_hash,
            response_body=result.response_body,
            status_code=result.status_code,
            created_at=result.created_at,
            expires_at=result.expires_at
        )

    def store(self, record: IdempotencyRecord) -> None:
        """Store idempotency record."""
        entity = IdempotencyKey(
            idempotency_key=record.idempotency_key,
            request_hash=record.request_hash,
            response_body=record.response_body,
            status_code=record.status_code,
            created_at=record.created_at,
            expires_at=record.expires_at
        )
        self.session.add(entity)
        self.session.commit()

    def cleanup_expired(self) -> int:
        """Delete expired records."""
        now = datetime.utcnow()
        stmt = delete(IdempotencyKey).where(IdempotencyKey.expires_at <= now)
        result = self.session.execute(stmt)
        self.session.commit()
        return result.rowcount
