import { Processor, Process, OnQueueCompleted, OnQueueFailed } from '@nestjs/bull';
import { Job, Queue } from 'bull';
import { InjectQueue } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { BatchJobEntity } from './batch-job.entity';
import { OrderEntity } from './order.entity';

/**
 * Batch processor for order processing (ADR-03: Batch Idempotency).
 * 
 * Uses BullMQ for reliable job queue with:
 * - Automatic retries on failure
 * - Job state persistence in Redis
 * - Concurrency control
 * - Rate limiting
 * 
 * Idempotency is achieved via:
 * - last_batch_run_id tracking on orders table
 * - Skipping already-processed records
 * - Atomic updates within transactions
 */
@Processor('order-batch')
export class OrderBatchProcessor {
  private readonly logger = new Logger(OrderBatchProcessor.name);

  constructor(
    @InjectQueue('order-batch') private readonly batchQueue: Queue,
    @InjectRepository(BatchJobEntity)
    private readonly batchJobRepo: Repository<BatchJobEntity>,
    @InjectRepository(OrderEntity)
    private readonly orderRepo: Repository<OrderEntity>,
    private readonly dataSource: DataSource,
  ) {}

  /**
   * Process a batch of orders.
   * 
   * Idempotency: Only processes orders where:
   * - last_batch_run_id IS NULL (never processed), OR
   * - last_batch_run_id != currentJobId (processed by different run)
   * 
   * @param job BullMQ job with batchRunId in data
   */
  @Process('process-orders')
  async processOrders(job: Job<{ batchRunId: number; chunkSize?: number }>) {
    const { batchRunId, chunkSize = 100 } = job.data;
    
    this.logger.log(`Starting order batch processing (runId=${batchRunId}, chunkSize=${chunkSize})`);

    // Update batch job status
    await this.batchJobRepo.update(batchRunId, {
      businessStatus: 'PROCESSING',
      startedAt: new Date(),
    });

    let processedCount = 0;
    let failedCount = 0;
    let hasMore = true;

    while (hasMore) {
      // Fetch unprocessed orders (idempotent query)
      const orders = await this.orderRepo.find({
        where: [
          { lastBatchRunId: null },
          { lastBatchRunId: job.id }, // Allow reprocessing own failed chunks
        ],
        order: { createdAt: 'ASC' },
        take: chunkSize,
      });

      if (orders.length === 0) {
        hasMore = false;
        break;
      }

      // Process chunk
      for (const order of orders) {
        try {
          await this.processOrder(order, batchRunId);
          processedCount++;
        } catch (error) {
          this.logger.error(`Failed to process order ${order.id}: ${error.message}`);
          failedCount++;
          
          // Mark order as failed (don't update last_batch_run_id)
          // It will be retried in next attempt
        }
      }

      // Update progress
      job.progress({
        processed: processedCount,
        failed: failedCount,
        total: processedCount + failedCount,
      });

      // Update batch job stats
      await this.batchJobRepo.update(batchRunId, {
        recordsProcessed: processedCount,
        recordsFailed: failedCount,
      });
    }

    this.logger.log(`Batch complete: processed=${processedCount}, failed=${failedCount}`);

    return {
      processed: processedCount,
      failed: failedCount,
      status: failedCount === 0 ? 'COMPLETED' : 'COMPLETED_WITH_ERRORS',
    };
  }

  /**
   * Process a single order.
   * 
   * Business logic template:
   * - Generate invoice
   * - Update inventory
   * - Send notifications
   * - Aggregate statistics
   * 
   * @param order Order entity to process
   * @param batchRunId Current batch run identifier
   */
  private async processOrder(order: OrderEntity, batchRunId: number): Promise<void> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      // TODO: Implement business logic here
      // Example:
      // await this.generateInvoice(order.id, queryRunner);
      // await this.updateInventory(order.id, queryRunner);
      // await this.sendNotification(order.id, queryRunner);

      // Mark as processed (idempotent update)
      await queryRunner.manager.update(OrderEntity, order.id, {
        lastBatchRunId: batchRunId,
        lastBatchRunAt: new Date(),
      });

      await queryRunner.commitTransaction();
      this.logger.debug(`Order ${order.id} processed successfully`);
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }

  /**
   * Called when the entire queue is completed.
   */
  @OnQueueCompleted()
  async onQueueCompleted(job: Job, result: any) {
    this.logger.log(`Queue completed: ${JSON.stringify(result)}`);
    
    if (job.data.batchRunId) {
      await this.batchJobRepo.update(job.data.batchRunId, {
        businessStatus: 'COMPLETED',
        endedAt: new Date(),
      });
    }
  }

  /**
   * Called when the entire queue fails.
   */
  @OnQueueFailed()
  async onQueueFailed(job: Job, err: Error) {
    this.logger.error(`Queue failed: ${err.message}`);
    
    if (job.data.batchRunId) {
      await this.batchJobRepo.update(job.data.batchRunId, {
        businessStatus: 'FAILED',
        endedAt: new Date(),
        errorMessage: err.message,
      });
    }
  }
}
