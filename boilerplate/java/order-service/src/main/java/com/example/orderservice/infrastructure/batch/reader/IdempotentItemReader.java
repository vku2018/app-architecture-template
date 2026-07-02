package com.example.orderservice.infrastructure.batch.reader;

import org.springframework.batch.item.ItemReader;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Component;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;

/**
 * Idempotent ItemReader for batch processing (ADR-03).
 * 
 * Reads records that have NOT been processed by the current batch run.
 * Uses last_batch_run_id to skip already-processed records, enabling:
 * - Restart from last successful chunk
 * - Idempotent re-execution
 * - Parallel job execution without duplicates
 * 
 * @param <T> The type of entity to read
 */
public abstract class IdempotentItemReader<T> implements ItemReader<T> {

    protected final JdbcTemplate jdbcTemplate;
    protected final String tableName;
    protected final Class<T> entityClass;
    protected final Long batchRunId;
    
    private List<T> results;
    private int currentIndex = 0;
    private boolean initialized = false;

    protected IdempotentItemReader(
        JdbcTemplate jdbcTemplate,
        String tableName,
        Class<T> entityClass,
        Long batchRunId
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.tableName = tableName;
        this.entityClass = entityClass;
        this.batchRunId = batchRunId;
    }

    /**
     * Read next unprocessed record.
     * 
     * Returns null when all records have been processed.
     * Skips records where last_batch_run_id = current batchRunId.
     */
    @Override
    public T read() {
        if (!initialized) {
            initialize();
            initialized = true;
        }

        if (currentIndex >= results.size()) {
            return null;
        }

        return results.get(currentIndex++);
    }

    /**
     * Initialize by fetching unprocessed records.
     * 
     * Query: SELECT * FROM table 
     *        WHERE last_batch_run_id IS NULL 
     *           OR last_batch_run_id != :batchRunId
     *        ORDER BY id ASC
     *        LIMIT :chunkSize
     */
    protected void initialize() {
        String sql = buildSelectSql();
        results = jdbcTemplate.query(sql, getRowMapper(), buildWhereParams());
    }

    /**
     * Build SELECT SQL for unprocessed records.
     * 
     * Subclasses can override to add custom WHERE conditions.
     */
    protected String buildSelectSql() {
        return String.format(
            "SELECT * FROM %s " +
            "WHERE last_batch_run_id IS NULL OR last_batch_run_id != ? " +
            "ORDER BY id ASC " +
            "LIMIT 1000",
            tableName
        );
    }

    /**
     * Build WHERE clause parameters.
     */
    protected Object[] buildWhereParams() {
        return new Object[]{batchRunId};
    }

    /**
     * Get RowMapper for entity conversion.
     */
    protected abstract RowMapper<T> getRowMapper();

    /**
     * Mark a record as processed by updating last_batch_run_id.
     * 
     * Called by IdempotentItemWriter after successful processing.
     */
    public void markAsProcessed(Long recordId) {
        String sql = String.format(
            "UPDATE %s SET last_batch_run_id = ?, last_batch_run_at = NOW() WHERE id = ?",
            tableName
        );
        jdbcTemplate.update(sql, batchRunId, recordId);
    }

    /**
     * Get count of remaining unprocessed records.
     */
    public int getRemainingCount() {
        String sql = String.format(
            "SELECT COUNT(*) FROM %s " +
            "WHERE last_batch_run_id IS NULL OR last_batch_run_id != ?",
            tableName
        );
        return jdbcTemplate.queryForObject(sql, Integer.class, batchRunId);
    }
}
