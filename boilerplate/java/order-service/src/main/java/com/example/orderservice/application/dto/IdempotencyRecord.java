package com.example.orderservice.application.dto;

import java.time.Instant;

/**
 * DTO for idempotency key storage and retrieval.
 */
public record IdempotencyRecord(
    String idempotencyKey,
    String requestHash,
    String responseBody,
    Integer statusCode,
    Instant createdAt,
    Instant expiresAt
) {
    public boolean isExpired() {
        return Instant.now().isAfter(expiresAt);
    }

    public static IdempotencyRecord of(String key, String hash, String body, Integer status, int ttlHours) {
        Instant now = Instant.now();
        Instant expiresAt = now.plusSeconds(ttlHours * 3600L);
        return new IdempotencyRecord(key, hash, body, status, now, expiresAt);
    }
}
