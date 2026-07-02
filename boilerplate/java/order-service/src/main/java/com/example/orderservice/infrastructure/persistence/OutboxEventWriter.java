package com.example.orderservice.infrastructure.persistence;

import com.example.orderservice.domain.events.DomainEvent;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Outbox writer for transactional event persistence.
 * 
 * Used by application services to write domain events to the outbox table
 * within the same database transaction as business logic.
 * 
 * @see OutboxEventRepository
 */
@Component
public class OutboxEventWriter {
    
    private final OutboxEventRepository repository;
    private final ObjectMapper objectMapper;
    
    public OutboxEventWriter(
        OutboxEventRepository repository,
        ObjectMapper objectMapper
    ) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }
    
    /**
     * Persist a domain event to the outbox table.
     * Must be called within a transaction.
     * 
     * @param aggregateType the type of aggregate (e.g., "Order")
     * @param aggregateId the ID of the aggregate
     * @param event the domain event to persist
     * @return the persisted outbox event
     */
    public OutboxEvent persist(String aggregateType, String aggregateId, DomainEvent event) {
        try {
            String payload = objectMapper.writeValueAsString(event);
            
            OutboxEvent outboxEvent = OutboxEvent.builder()
                .eventType(event.getClass().getSimpleName())
                .aggregateId(aggregateId)
                .createdAt(OffsetDateTime.now())
                .status("PENDING")
                .payload(payload)
                .retryCount(0)
                .build();
            
            return repository.save(outboxEvent);
        } catch (JsonProcessingException e) {
            throw new RuntimeException("Failed to serialize event to JSON", e);
        }
    }
    
    /**
     * Persist multiple domain events atomically.
     * Must be called within a transaction.
     * 
     * @param events list of (aggregateType, aggregateId, event) tuples
     * @return list of persisted outbox events
     */
    public java.util.List<OutboxEvent> persistAll(
        java.util.List<EventEntry> events
    ) {
        return events.stream()
            .map(entry -> persist(entry.aggregateType, entry.aggregateId, entry.event))
            .toList();
    }
    
    /**
     * Helper record for batch event persistence.
     */
    public record EventEntry(String aggregateType, String aggregateId, DomainEvent event) {}
}
