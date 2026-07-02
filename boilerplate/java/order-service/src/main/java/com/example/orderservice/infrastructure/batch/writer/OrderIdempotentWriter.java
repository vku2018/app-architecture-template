package com.example.orderservice.infrastructure.batch.writer;

import org.springframework.batch.item.Chunk;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Concrete ItemWriter for Order entities (ADR-03: Batch Idempotency).
 * 
 * Marks orders as processed by updating last_batch_run_id.
 * Used in conjunction with OrderIdempotentReader.
 * 
 * Usage:
 * <pre>
 * {@code
 * OrderIdempotentWriter writer = new OrderIdempotentWriter(
 *     jdbcTemplate,
 *     100L  // batch run ID
 * );
 * 
 * Step step = stepBuilderFactory
 *     .chunk(100)
 *     .reader(reader)
 *     .processor(processor)
 *     .writer(writer)
 *     .build();
 * }
 * </pre>
 */
public class OrderIdempotentWriter extends IdempotentItemWriter<Long> {

    public OrderIdempotentWriter(JdbcTemplate jdbcTemplate, Long batchRunId) {
        super(jdbcTemplate, "orders", batchRunId);
    }

    @Override
    protected Long extractRecordId(Long orderId) {
        // Item is already the order ID in this simple case
        return orderId;
    }

    /**
     * Override to add custom post-processing logic.
     * Called after updating last_batch_run_id.
     */
    @Override
    public void write(Chunk<? extends Long> chunk) {
        super.write(chunk);
        // TODO: Add custom post-processing (e.g., send notifications, update cache)
    }
}
