package com.example.orderservice.infrastructure.persistence.idempotency;

import com.example.orderservice.application.dto.IdempotencyRecord;
import com.example.orderservice.application.port.IdempotencyPort;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.Optional;

/**
 * JPA adapter for idempotency key operations.
 */
@Component
public class JpaIdempotencyAdapter implements IdempotencyPort {

    private static final int TTL_HOURS = 24;

    private final IdempotencyKeyRepository repository;

    public JpaIdempotencyAdapter(IdempotencyKeyRepository repository) {
        this.repository = repository;
    }

    @Override
    public Optional<IdempotencyRecord> getCached(String idempotencyKey) {
        return repository.findByKeyAndNotExpired(idempotencyKey, Instant.now())
                .map(entity -> new IdempotencyRecord(
                        entity.getIdempotencyKey(),
                        entity.getRequestHash(),
                        entity.getResponseBody(),
                        entity.getStatusCode(),
                        entity.getCreatedAt(),
                        entity.getExpiresAt()
                ));
    }

    @Override
    public void store(IdempotencyRecord record) {
        IdempotencyKeyEntity entity = new IdempotencyKeyEntity(
                record.idempotencyKey(),
                record.requestHash(),
                record.responseBody(),
                record.statusCode(),
                record.expiresAt()
        );
        repository.save(entity);
    }

    @Override
    public void cleanupExpired() {
        repository.deleteExpired(Instant.now());
    }
}
