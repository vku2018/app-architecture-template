package com.example.orderservice.application.port;

import com.example.orderservice.application.dto.IdempotencyRecord;
import java.util.Optional;

/**
 * Port for idempotency key operations.
 */
public interface IdempotencyPort {

    /**
     * Try to get cached response for idempotency key.
     * Returns empty if key not found or expired.
     */
    Optional<IdempotencyRecord> getCached(String idempotencyKey);

    /**
     * Store idempotency key with response for future deduplication.
     */
    void store(IdempotencyRecord record);

    /**
     * Delete expired idempotency keys (cleanup).
     */
    void cleanupExpired();
}
