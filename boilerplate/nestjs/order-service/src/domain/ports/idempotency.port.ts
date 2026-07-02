import { IdempotencyRecord } from '../models/idempotency-record.model';

/**
 * Port for idempotency key operations.
 */
export abstract class IdempotencyPort {
  /**
   * Get cached response for idempotency key.
   * Returns null if key not found or expired.
   */
  abstract getCached(idempotencyKey: string): Promise<IdempotencyRecord | null>;

  /**
   * Store idempotency key with response.
   */
  abstract store(record: IdempotencyRecord): Promise<void>;

  /**
   * Delete expired records. Returns count deleted.
   */
  abstract cleanupExpired(): Promise<number>;
}
