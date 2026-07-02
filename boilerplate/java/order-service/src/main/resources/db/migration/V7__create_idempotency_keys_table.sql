-- Idempotency Keys table for API idempotency (ADR-04)
-- Stores idempotency keys with request hash and cached response
-- TTL: 24 hours (enforced by application)

CREATE TABLE idempotency_keys (
    id BIGSERIAL PRIMARY KEY,
    idempotency_key VARCHAR(255) NOT NULL UNIQUE,
    request_hash VARCHAR(64) NOT NULL,  -- SHA-256 hex
    response_body TEXT NOT NULL,        -- Cached JSON response
    status_code INTEGER NOT NULL,       -- HTTP status code
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,      -- TTL: created_at + 24 hours
    CONSTRAINT idx_idempotency_key_expiry UNIQUE (idempotency_key, expires_at)
);

-- Index for efficient lookup by key
CREATE INDEX idx_idempotency_keys_lookup ON idempotency_keys(idempotency_key, expires_at);

-- Index for cleanup of expired keys
CREATE INDEX idx_idempotency_keys_cleanup ON idempotency_keys(expires_at);

-- Comment
COMMENT ON TABLE idempotency_keys IS 'Stores idempotency keys for API request deduplication (ADR-04)';
