package com.example.orderservice.infrastructure.idempotency;

import com.example.orderservice.application.dto.IdempotencyRecord;
import com.example.orderservice.application.port.IdempotencyPort;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.util.StreamUtils;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingRequestWrapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Optional;

/**
 * Filter for API idempotency (ADR-04).
 * Intercepts POST/PUT/PATCH requests with Idempotency-Key header.
 * Returns cached response for duplicate requests within TTL window.
 */
@Component
@Order(2) // After rate limiting, before authentication
public class IdempotencyFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(IdempotencyFilter.class);
    private static final String IDEMPOTENCY_KEY_HEADER = "Idempotency-Key";

    private final IdempotencyPort idempotencyPort;
    private final ObjectMapper objectMapper;

    public IdempotencyFilter(IdempotencyPort idempotencyPort, ObjectMapper objectMapper) {
        this.idempotencyPort = idempotencyPort;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {

        // Only process mutating requests with idempotency key
        String method = request.getMethod();
        if (!isMutatingMethod(method)) {
            filterChain.doFilter(request, response);
            return;
        }

        String idempotencyKey = request.getHeader(IDEMPOTENCY_KEY_HEADER);
        if (idempotencyKey == null || idempotencyKey.isBlank()) {
            filterChain.doFilter(request, response);
            return;
        }

        // Wrap request to cache body for hash computation
        ContentCachingRequestWrapper wrappedRequest = new ContentCachingRequestWrapper(request);

        // Compute request hash (SHA-256 of method + URI + body)
        String requestHash = computeRequestHash(wrappedRequest);

        // Check for existing idempotency record
        Optional<IdempotencyRecord> cached = idempotencyPort.getCached(idempotencyKey);

        if (cached.isPresent()) {
            IdempotencyRecord record = cached.get();

            // Verify request hash matches (same key + different payload = conflict)
            if (!record.requestHash().equals(requestHash)) {
                log.warn("Idempotency key {} reused with different payload", idempotencyKey);
                response.sendError(HttpServletResponse.SC_CONFLICT,
                        "Idempotency-Key already used with different request payload");
                return;
            }

            // Return cached response
            log.info("Returning cached response for idempotency key {}", idempotencyKey);
            response.setStatus(record.statusCode());
            response.setContentType("application/json");
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            response.getWriter().write(record.responseBody());
            response.getWriter().flush();
            return;
        }

        // New request - proceed with filter chain and cache response
        IdempotencyResponseWrapper responseWrapper = new IdempotencyResponseWrapper(response);
        filterChain.doFilter(wrappedRequest, responseWrapper);

        // Cache successful responses (2xx, 3xx)
        int statusCode = responseWrapper.getStatus();
        if (statusCode >= 200 && statusCode < 400) {
            String responseBody = responseWrapper.getCachedBody();
            IdempotencyRecord record = IdempotencyRecord.of(
                    idempotencyKey,
                    requestHash,
                    responseBody,
                    statusCode,
                    24
            );
            idempotencyPort.store(record);
            log.info("Cached response for idempotency key {}", idempotencyKey);
        }
    }

    private boolean isMutatingMethod(String method) {
        return "POST".equalsIgnoreCase(method)
                || "PUT".equalsIgnoreCase(method)
                || "PATCH".equalsIgnoreCase(method);
    }

    private String computeRequestHash(ContentCachingRequestWrapper request) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            digest.update(request.getMethod().getBytes(StandardCharsets.UTF_8));
            digest.update(request.getRequestURI().getBytes(StandardCharsets.UTF_8));

            byte[] bodyBytes = request.getContentAsByteArray();
            if (bodyBytes.length > 0) {
                digest.update(bodyBytes);
            }

            byte[] hashBytes = digest.digest();
            StringBuilder hexString = new StringBuilder(64);
            for (byte b : hashBytes) {
                String hex = Integer.toHexString(0xff & b);
                if (hex.length() == 1) {
                    hexString.append('0');
                }
                hexString.append(hex);
            }
            return hexString.toString();
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException("SHA-256 not available", e);
        }
    }
}
