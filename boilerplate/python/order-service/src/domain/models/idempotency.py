"""Domain models for idempotency key storage."""
from dataclasses import dataclass
from datetime import datetime
from typing import Optional
from uuid import UUID


@dataclass
class IdempotencyRecord:
    """Domain model for idempotency key record."""
    idempotency_key: str
    request_hash: str
    response_body: str
    status_code: int
    created_at: datetime
    expires_at: datetime

    def is_expired(self) -> bool:
        """Check if record has expired."""
        return datetime.utcnow() > self.expires_at

    @classmethod
    def create(cls, idempotency_key: str, request_hash: str, response_body: str, 
               status_code: int, ttl_hours: int = 24) -> 'IdempotencyRecord':
        """Create new record with TTL."""
        now = datetime.utcnow()
        from datetime import timedelta
        expires_at = now + timedelta(hours=ttl_hours)
        return cls(
            idempotency_key=idempotency_key,
            request_hash=request_hash,
            response_body=response_body,
            status_code=status_code,
            created_at=now,
            expires_at=expires_at
        )
