import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BatchJobEntity } from '../infrastructure/persistence/batch-job.entity';
import { OrderEntity } from '../infrastructure/persistence/order.entity';
import { BatchJobService } from './services/batch-job.service';
import { OrderBatchProcessor } from '../infrastructure/batch/order-batch.processor';

/**
 * Batch module configuration (ADR-03: Batch Idempotency).
 * 
 * Registers:
 * - BullMQ queue for order batch processing
 * - Batch job service for lifecycle management
 * - Order batch processor for idempotent processing
 * - TypeORM entities for persistence
 */
@Module({
  imports: [
    // BullMQ queue configuration
    BullModule.registerQueue({
      name: 'order-batch',
      redis: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
      },
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
      },
    }),

    // TypeORM entities
    TypeOrmModule.forFeature([BatchJobEntity, OrderEntity]),
  ],
  providers: [BatchJobService, OrderBatchProcessor],
  exports: [BatchJobService, BullModule],
})
export class BatchModule {}
