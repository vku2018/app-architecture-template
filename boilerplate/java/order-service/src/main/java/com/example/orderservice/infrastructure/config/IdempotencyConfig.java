package com.example.orderservice.infrastructure.config;

import com.example.orderservice.infrastructure.idempotency.IdempotencyFilter;
import com.example.orderservice.infrastructure.persistence.idempotency.IdempotencyKeyRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;

/**
 * Configuration for API idempotency (ADR-04).
 * Auto-registers IdempotencyFilter for all mutating endpoints.
 */
@Configuration
public class IdempotencyConfig {

    @Bean
    public FilterRegistrationBean<IdempotencyFilter> idempotencyFilter(
            com.example.orderservice.application.port.IdempotencyPort idempotencyPort,
            ObjectMapper objectMapper
    ) {
        FilterRegistrationBean<IdempotencyFilter> registration = new FilterRegistrationBean<>();
        registration.setFilter(new IdempotencyFilter(idempotencyPort, objectMapper));
        registration.addUrlPatterns("/api/v1/*");
        registration.setOrder(Ordered.HIGHEST_PRECEDENCE + 2); // After rate limit, before auth
        registration.setEnabled(true);
        return registration;
    }
}
