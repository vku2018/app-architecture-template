package com.example.orderservice.infrastructure.persistence.idempotency;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;

/**
 * Spring Data JPA repository for idempotency keys.
 */
@Repository
public interface IdempotencyKeyRepository extends JpaRepository<IdempotencyKeyEntity, Long> {

    /**
     * Find idempotency key by key value if not expired.
     */
    @Query("SELECT e FROM IdempotencyKeyEntity e WHERE e.idempotencyKey = :key AND e.expiresAt > :now")
    Optional<IdempotencyKeyEntity> findByKeyAndNotExpired(@Param("key") String key, @Param("now") Instant now);

    /**
     * Delete expired idempotency keys (cleanup job).
     */
    @Modifying
    @Query("DELETE FROM IdempotencyKeyEntity e WHERE e.expiresAt <= :now")
    void deleteExpired(@Param("now") Instant now);
}
