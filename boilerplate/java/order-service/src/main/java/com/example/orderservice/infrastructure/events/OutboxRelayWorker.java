package com.example.orderservice.infrastructure.events;

import com.example.orderservice.domain.events.DomainEvent;
import com.example.orderservice.domain.ports.EventPublisher;
import com.example.orderservice.infrastructure.persistence.OutboxEvent;
import com.example.orderservice.infrastructure.persistence.OutboxEventRepository;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * Outbox relay worker.
 * 
 * Polls pending outbox events and publishes them via the EventPublisher port.
 * Marks events as SENT after successful publish.
 * Retries FAILED events up to MAX_RETRIES, then dead-letters them.
 * 
 * ADR-02: Transactional Outbox Pattern
 */
@Component
public class OutboxRelayWorker {
    
    private static final Logger log = LoggerFactory.getLogger(OutboxRelayWorker.class);
    private static final int MAX_RETRIES = 3;
    private static final int BATCH_SIZE = 100;
    
    private final OutboxEventRepository outboxRepository;
    private final EventPublisher eventPublisher;
    private final ObjectMapper objectMapper;
    
    public OutboxRelayWorker(
        OutboxEventRepository outboxRepository,
        EventPublisher eventPublisher,
        ObjectMapper objectMapper
    ) {
        this.outboxRepository = outboxRepository;
        this.eventPublisher = eventPublisher;
        this.objectMapper = objectMapper;
    }
    
    /**
     * Poll outbox every 10 seconds and publish pending events.
     */
    @Scheduled(fixedRate = 10000)
    @Transactional
    public void processOutbox() {
        // Find pending events
        List<OutboxEvent> pending = outboxRepository.findByStatusOrderByCreatedAtAsc("PENDING");
        
        // Find failed events that can be retried
        List<OutboxEvent> retryable = outboxRepository.findByStatusAndRetryCountLessThanOrderByCreatedAtAsc(
            "FAILED", MAX_RETRIES
        );
        
        List<OutboxEvent> eventsToProcess = java.util.stream.Stream
            .concat(pending.stream(), retryable.stream())
            .limit(BATCH_SIZE)
            .toList();
        
        for (OutboxEvent event : eventsToProcess) {
            try {
                DomainEvent domainEvent = deserializeEvent(event);
                eventPublisher.publish(domainEvent);
                
                // Mark as sent
                event.setStatus("SENT");
                event.setSentAt(OffsetDateTime.now());
                
            } catch (Exception e) {
                log.warn("Failed to publish outbox event {}: {}", event.getId(), e.getMessage());
                
                // Increment retry count
                event.setRetryCount(event.getRetryCount() + 1);
                event.setErrorMessage(e.getMessage());
                
                if (event.getRetryCount() >= MAX_RETRIES) {
                    // Dead-letter: mark as failed permanently
                    event.setStatus("FAILED");
                    log.error("Event {} moved to dead-letter after {} retries", event.getId(), MAX_RETRIES);
                }
            }
        }
        
        // Save all changes
        if (!eventsToProcess.isEmpty()) {
            outboxRepository.saveAll(eventsToProcess);
        }
    }
    
    /**
     * Deserialize JSON payload back to domain event.
     */
    private DomainEvent deserializeEvent(OutboxEvent event) throws Exception {
        // In production: use event type registry for proper deserialization
        return objectMapper.readValue(event.getPayload(), new TypeReference<DomainEvent>() {});
    }
}
