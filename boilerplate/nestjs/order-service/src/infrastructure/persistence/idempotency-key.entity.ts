import { Entity, PrimaryGeneratedColumn, Column, Index } from 'typeorm';

/**
 * TypeORM entity for idempotency key storage (ADR-04).
 * Stores request hash and cached response for deduplication.
 */
@Entity('idempotency_keys')
@Index('ix_idempotency_keys_lookup', ['idempotencyKey', 'expiresAt'])
@Index('ix_idempotency_keys_cleanup', ['expiresAt'])
export class IdempotencyKeyEntity {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id: number;

  @Column({ type: 'varchar', length: 255, unique: true })
  idempotencyKey: string;

  @Column({ type: 'varchar', length: 64 })
  requestHash: string;

  @Column({ type: 'text' })
  responseBody: string;

  @Column({ type: 'int' })
  statusCode: number;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'timestamp' })
  expiresAt: Date;

  /**
   * Check if record has expired.
   */
  isExpired(): boolean {
    return new Date() > this.expiresAt;
  }
}
