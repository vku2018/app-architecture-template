/**
 * Domain model for idempotency key record.
 */
export interface IdempotencyRecord {
  idempotencyKey: string;
  requestHash: string;
  responseBody: string;
  statusCode: number;
  createdAt: Date;
  expiresAt: Date;
  isExpired(): boolean;
}

/**
 * Create new idempotency record with TTL.
 */
export function createIdempotencyRecord(
  idempotencyKey: string,
  requestHash: string,
  responseBody: string,
  statusCode: number,
  ttlHours: number = 24,
): IdempotencyRecord {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlHours * 60 * 60 * 1000);

  return {
    idempotencyKey,
    requestHash,
    responseBody,
    statusCode,
    createdAt: now,
    expiresAt,
    isExpired(): boolean {
      return new Date() > expiresAt;
    },
  };
}
