"""Port for idempotency key operations."""
from abc import ABC, abstractmethod
from typing import Optional
from uuid import UUID

from src.domain.models.idempotency import IdempotencyRecord


class IdempotencyPort(ABC):
    """Port for idempotency key storage and retrieval."""

    @abstractmethod
    def get_cached(self, idempotency_key: str) -> Optional[IdempotencyRecord]:
        """Get cached response for idempotency key.
        
        Returns None if key not found or expired.
        """
        pass

    @abstractmethod
    def store(self, record: IdempotencyRecord) -> None:
        """Store idempotency key with response."""
        pass

    @abstractmethod
    def cleanup_expired(self) -> int:
        """Delete expired records. Returns count deleted."""
        pass
