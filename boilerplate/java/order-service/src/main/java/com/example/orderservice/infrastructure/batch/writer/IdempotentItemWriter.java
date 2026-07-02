package com.example.orderservice.infrastructure.batch.writer;

import org.springframework.batch.item.Chunk;
import org.springframework.batch.item.ItemWriter;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Idempotent ItemWriter for batch processing (ADR-03).
 * 
 * Updates last_batch_run_id on processed records, enabling:
 * - Restart from last successful chunk
 * - Idempotent re-execution (skips already-processed)
 * - Audit trail of batch processing
 * 
 * Works in conjunction with IdempotentItemReader.
 * 
 * @param <T> The type of entity to write
 */
public abstract class IdempotentItemWriter<T> implements ItemWriter<T> {

    protected final JdbcTemplate jdbcTemplate;
    protected final String tableName;
    protected final Long batchRunId;

    protected IdempotentItemWriter(
        JdbcTemplate jdbcTemplate,
        String tableName,
        Long batchRunId
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.tableName = tableName;
        this.batchRunId = batchRunId;
    }

    /**
     * Write a chunk of processed records.
     * 
     * Updates last_batch_run_id and last_batch_run_at for each record.
     * Called after successful ItemProcessor execution.
     * 
     * @param chunk Chunk of processed entities to mark as complete
     */
    @Override
    public void write(Chunk<? extends T> chunk) {
        if (chunk.isEmpty()) {
            return;
        }

        String sql = buildUpdateSql();
        
        for (T item : chunk.getItems()) {
            Long recordId = extractRecordId(item);
            if (recordId != null) {
                jdbcTemplate.update(sql, batchRunId, recordId);
            }
        }
    }

    /**
     * Build UPDATE SQL for marking records as processed.
     * 
     * Default implementation updates last_batch_run_id and last_batch_run_at.
     * Subclasses can override for custom update logic.
     */
    protected String buildUpdateSql() {
        return String.format(
            "UPDATE %s SET last_batch_run_id = ?, last_batch_run_at = NOW() WHERE id = ?",
            tableName
        );
    }

    /**
     * Extract the record ID from the entity.
     * 
     * Subclasses must implement to return the entity's ID.
     */
    protected abstract Long extractRecordId(T item);

    /**
     * Get count of records processed by current batch run.
     * 
     * Useful for progress tracking and logging.
     */
    public int getProcessedCount() {
        String sql = String.format(
            "SELECT COUNT(*) FROM %s WHERE last_batch_run_id = ?",
            tableName
        );
        return jdbcTemplate.queryForObject(sql, Integer.class, batchRunId);
    }
}
