package com.example.orderservice.infrastructure.persistence;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

/**
 * Repository for outbox events.
 * 
 * Used to persist domain events to the outbox table within the same
 * transaction as business logic (ADR-02: Transactional Outbox Pattern).
 */
@Repository
public interface OutboxEventRepository extends JpaRepository<OutboxEvent, UUID> {
    
    /**
     * Find all pending events ready for publishing.
     * 
     * @return list of pending outbox events
     */
    List<OutboxEvent> findByStatusOrderByCreatedAtAsc(String status);
    
    /**
     * Find all events that failed but can be retried.
     * 
     * @param status FAILED status
     * @param maxRetries maximum retry count
     * @return list of retryable events
     */
    List<OutboxEvent> findByStatusAndRetryCountLessThanOrderByCreatedAtAsc(String status, int maxRetries);
}
