package com.example.orderservice.infrastructure.batch.config;

import org.springframework.batch.core.configuration.support.DefaultBatchConfiguration;
import org.springframework.batch.core.repository.JobRepository;
import org.springframework.batch.core.repository.support.JobRepositoryFactoryBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.PlatformTransactionManager;

import javax.sql.DataSource;

/**
 * Spring Batch configuration with PostgreSQL JobRepository.
 * 
 * Provides persistent job execution state for restart capability (ADR-03).
 * 
 * Key features:
 * - JobRepository backed by PostgreSQL (not in-memory H2)
 * - Transaction manager for chunk-oriented processing
 * - Isolation level for concurrent job executions
 * 
 * @see JobRepository
 * @see DefaultBatchConfiguration
 */
@Configuration
public class BatchConfig extends DefaultBatchConfiguration {

    private final DataSource dataSource;

    public BatchConfig(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    /**
     * Custom JobRepository with PostgreSQL dialect.
     * 
     * Uses isolation level READ_COMMITTED to allow concurrent job executions
     * while preventing dirty reads.
     */
    @Bean
    @Override
    public JobRepository jobRepository() {
        JobRepositoryFactoryBean factory = new JobRepositoryFactoryBean();
        factory.setDataSource(dataSource);
        factory.setTransactionManager(new DataSourceTransactionManager(dataSource));
        factory.setIsolationLevelForCreate("ISOLATION_READ_COMMITTED");
        factory.setValidateTransactionState(true);
        try {
            factory.afterPropertiesSet();
        } catch (Exception e) {
            throw new RuntimeException("Failed to initialize JobRepository", e);
        }
        try {
            return factory.getObject();
        } catch (Exception e) {
            throw new RuntimeException("Failed to get JobRepository", e);
        }
    }

    /**
     * JdbcTemplate for batch-specific queries.
     * 
     * Used by custom ItemReader/ItemWriter for direct SQL operations.
     */
    @Bean
    public JdbcTemplate batchJdbcTemplate() {
        return new JdbcTemplate(dataSource);
    }
}
