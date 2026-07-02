package com.example.orderservice.infrastructure.idempotency;

import com.example.orderservice.application.dto.IdempotencyRecord;
import com.example.orderservice.application.port.IdempotencyPort;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Unit tests for IdempotencyFilter.
 */
class IdempotencyFilterTest {

    private IdempotencyPort idempotencyPort;
    private ObjectMapper objectMapper;
    private IdempotencyFilter filter;

    @BeforeEach
    void setUp() {
        idempotencyPort = mock(IdempotencyPort.class);
        objectMapper = new ObjectMapper();
        filter = new IdempotencyFilter(idempotencyPort, objectMapper);
    }

    @Test
    void shouldSkipNonMutatingRequests() throws Exception {
        // Given
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/orders");
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain filterChain = new MockFilterChain();

        // When
        filter.doFilterInternal(request, response, filterChain);

        // Then
        verify(idempotencyPort, never()).getCached(any());
        assertThat(filterChain.getRequest()).isEqualTo(request);
    }

    @Test
    void shouldSkipMutatingRequestsWithoutIdempotencyKey() throws Exception {
        // Given
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/orders");
        request.setContent("{\"orderId\":1}".getBytes());
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain filterChain = new MockFilterChain();

        // When
        filter.doFilterInternal(request, response, filterChain);

        // Then
        verify(idempotencyPort, never()).getCached(any());
        assertThat(filterChain.getRequest()).isEqualTo(request);
    }

    @Test
    void shouldReturnCachedResponseForDuplicateRequest() throws Exception {
        // Given
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/orders");
        request.addHeader("Idempotency-Key", "key-123");
        request.setContent("{\"orderId\":1}".getBytes());

        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain filterChain = new MockFilterChain();

        IdempotencyRecord cachedRecord = IdempotencyRecord.of(
                "key-123",
                "hash123",
                "{\"id\":1,\"status\":\"created\"}",
                201,
                24
        );
        when(idempotencyPort.getCached("key-123")).thenReturn(Optional.of(cachedRecord));

        // When
        filter.doFilterInternal(request, response, filterChain);

        // Then
        assertThat(response.getStatus()).isEqualTo(201);
        assertThat(response.getContentAsString()).isEqualTo("{\"id\":1,\"status\":\"created\"}");
        verify(filterChain, never()).doFilter(any(), any());
    }

    @Test
    void shouldReturnConflictForDifferentPayloadWithSameKey() throws Exception {
        // Given
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/orders");
        request.addHeader("Idempotency-Key", "key-123");
        request.setContent("{\"orderId\":2}".getBytes()); // Different payload

        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain filterChain = new MockFilterChain();

        IdempotencyRecord cachedRecord = IdempotencyRecord.of(
                "key-123",
                "different-hash", // Hash of different payload
                "{\"id\":1}",
                201,
                24
        );
        when(idempotencyPort.getCached("key-123")).thenReturn(Optional.of(cachedRecord));

        // When
        filter.doFilterInternal(request, response, filterChain);

        // Then
        assertThat(response.getStatus()).isEqualTo(409); // Conflict
        assertThat(response.getErrorMessage()).contains("different payload");
    }
}
