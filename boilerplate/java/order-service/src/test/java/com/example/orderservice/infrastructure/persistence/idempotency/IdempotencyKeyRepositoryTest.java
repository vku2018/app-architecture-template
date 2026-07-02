package com.example.orderservice.infrastructure.persistence.idempotency;

import com.example.orderservice.application.port.IdempotencyPort;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.test.context.ActiveProfiles;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Integration tests for idempotency key repository.
 */
@DataJpaTest
@ActiveProfiles("test")
class IdempotencyKeyRepositoryTest {

    @Autowired
    private TestEntityManager entityManager;

    @Autowired
    private IdempotencyKeyRepository repository;

    private IdempotencyKeyEntity testEntity;

    @BeforeEach
    void setUp() {
        Instant now = Instant.now();
        testEntity = new IdempotencyKeyEntity(
                "test-key-123",
                "abc123hash",
                "{\"id\":1}",
                200,
                now.plusSeconds(86400) // 24 hours
        );
        entityManager.persist(testEntity);
        entityManager.flush();
    }

    @Test
    void shouldFindByKeyAndNotExpired() {
        // When
        Optional<IdempotencyKeyEntity> found = repository.findByKeyAndNotExpired(
                "test-key-123",
                Instant.now()
        );

        // Then
        assertThat(found).isPresent();
        assertThat(found.get().getIdempotencyKey()).isEqualTo("test-key-123");
        assertThat(found.get().getRequestHash()).isEqualTo("abc123hash");
    }

    @Test
    void shouldNotFindExpiredKey() {
        // Given
        Instant past = Instant.now().minusSeconds(86400);
        IdempotencyKeyEntity expiredEntity = new IdempotencyKeyEntity(
                "expired-key",
                "xyz789hash",
                "{\"error\":\"expired\"}",
                200,
                past // Already expired
        );
        entityManager.persist(expiredEntity);
        entityManager.flush();

        // When
        Optional<IdempotencyKeyEntity> found = repository.findByKeyAndNotExpired(
                "expired-key",
                Instant.now()
        );

        // Then
        assertThat(found).isEmpty();
    }

    @Test
    void shouldDeleteExpiredKeys() {
        // Given
        Instant past = Instant.now().minusSeconds(3600);
        IdempotencyKeyEntity expiredEntity = new IdempotencyKeyEntity(
                "expired-key-2",
                "expiredhash",
                "{\"error\":\"expired\"}",
                200,
                past
        );
        entityManager.persist(expiredEntity);
        entityManager.flush();

        // When
        repository.deleteExpired(Instant.now());
        entityManager.flush();
        entityManager.clear();

        // Then
        Optional<IdempotencyKeyEntity> found = repository.findById(expiredEntity.getId());
        assertThat(found).isEmpty();

        // Non-expired should remain
        Optional<IdempotencyKeyEntity> stillExists = repository.findById(testEntity.getId());
        assertThat(stillExists).isPresent();
    }
}
