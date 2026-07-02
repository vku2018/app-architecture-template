import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';

/**
 * TypeORM entity for tracking batch job executions (ADR-03).
 * 
 * Stores business status independent of queue implementation (BullMQ).
 * Used for audit trail and manual intervention.
 */
@Entity('batch_jobs')
export class BatchJobEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ type: 'varchar', length: 255 })
  jobName!: string;

  @Column({ type: 'varchar', length: 100 })
  jobType!: string;

  @Column({ type: 'enum', enum: ['SCHEDULED', 'PROCESSING', 'COMPLETED', 'FAILED', 'CANCELLED'] })
  businessStatus!: 'SCHEDULED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

  @Column({ type: 'timestamp with time zone', nullable: true })
  startedAt?: Date;

  @Column({ type: 'timestamp with time zone', nullable: true })
  endedAt?: Date;

  @Column({ type: 'int', default: 0 })
  recordsProcessed!: number;

  @Column({ type: 'int', default: 0 })
  recordsFailed!: number;

  @Column({ type: 'text', nullable: true })
  errorMessage?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
