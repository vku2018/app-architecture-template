package com.example.orderservice.infrastructure.batch.reader;

import com.example.orderservice.domain.models.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Component;

import java.sql.ResultSet;
import java.sql.SQLException;

/**
 * Concrete ItemReader for Order entities (ADR-03: Batch Idempotency).
 * 
 * Reads orders that haven't been processed by the current batch run.
 * Used for batch operations like order reconciliation, reporting, etc.
 * 
 * Usage:
 * <pre>
 * {@code
 * OrderIdempotentReader reader = new OrderIdempotentReader(
 *     jdbcTemplate,
 *     orderId,
 *     100L  // batch run ID
 * );
 * 
 * Step step = stepBuilderFactory
 *     .<Order, OrderReport>step("orderProcessingStep")
 *     .<Order, OrderReport>chunk(100)
 *     .reader(reader)
 *     .processor(processor)
 *     .writer(writer)
 *     .build();
 * }
 * </pre>
 */
@Component
public class OrderIdempotentReader extends IdempotentItemReader<Order> {

    public OrderIdempotentReader(JdbcTemplate jdbcTemplate, Long batchRunId) {
        super(jdbcTemplate, "orders", Order.class, batchRunId);
    }

    @Override
    protected RowMapper<Order> getRowMapper() {
        return new OrderRowMapper();
    }

    /**
     * RowMapper for Order entity.
     * Maps database row to domain Order object.
     */
    private static class OrderRowMapper implements RowMapper<Order> {
        @Override
        public Order mapRow(ResultSet rs, int rowNum) throws SQLException {
            // Note: This is a simplified mapping for batch processing
            // In production, use proper Order constructor with all fields
            return null; // TODO: Implement proper Order mapping
        }
    }

    /**
     * Override to add custom filtering (e.g., only PENDING orders).
     */
    @Override
    protected String buildSelectSql() {
        return String.format(
            "SELECT * FROM %s " +
            "WHERE (last_batch_run_id IS NULL OR last_batch_run_id != ?) " +
            "AND status = 'CONFIRMED' " +
            "ORDER BY created_at ASC " +
            "LIMIT 1000",
            tableName
        );
    }
}
