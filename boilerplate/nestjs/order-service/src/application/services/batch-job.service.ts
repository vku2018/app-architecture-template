import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BatchJobEntity } from './batch-job.entity';

/**
 * Service for managing batch job lifecycle (ADR-03).
 * 
 * Responsibilities:
 * - Create batch job records
 * - Enqueue batch jobs to BullMQ
 * - Monitor job progress
 * - Handle manual retries
 */
@Injectable()
export class BatchJobService {
  private readonly logger = new Logger(BatchJobService.name);

  constructor(
    @InjectQueue('order-batch') private readonly batchQueue: Queue,
    @InjectRepository(BatchJobEntity)
    private readonly batchJobRepo: Repository<BatchJobEntity>,
  ) {}

  /**
   * Create and start a new batch job.
   * 
   * @param jobName Human-readable name (e.g., "Daily Order Processing")
   * @param jobType Type identifier (e.g., "ORDER_PROCESSING")
   * @param options Job options (concurrency, attempts, etc.)
   * @returns Created batch job entity
   */
  async createBatchJob(
    jobName: string,
    jobType: string,
    options: {
      chunkSize?: number;
      concurrency?: number;
      attempts?: number;
    } = {},
  ): Promise<BatchJobEntity> {
    // Create batch job record
    const batchJob = this.batchJobRepo.create({
      jobName,
      jobType,
      businessStatus: 'SCHEDULED',
      recordsProcessed: 0,
      recordsFailed: 0,
    });

    const savedJob = await this.batchJobRepo.save(batchJob);

    // Enqueue to BullMQ
    await this.batchQueue.add(
      'process-orders',
      {
        batchRunId: savedJob.id,
        chunkSize: options.chunkSize || 100,
      },
      {
        attempts: options.attempts || 3,
        backoff: {
          type: 'exponential',
          delay: 2000, // 2s, 4s, 8s...
        },
        removeOnComplete: {
          age: 3600, // Keep completed jobs for 1 hour
        },
        removeOnFail: {
          age: 86400, // Keep failed jobs for 24 hours
        },
      },
    );

    this.logger.log(`Batch job created: id=${savedJob.id}, name=${jobName}`);

    return savedJob;
  }

  /**
   * Get batch job by ID.
   */
  async getBatchJob(id: number): Promise<BatchJobEntity | null> {
    return this.batchJobRepo.findOne({ where: { id } });
  }

  /**
   * Get all batch jobs with optional filtering.
   */
  async getBatchJobs(filters?: {
    status?: string;
    jobType?: string;
    limit?: number;
  }): Promise<BatchJobEntity[]> {
    const where: any = {};
    
    if (filters?.status) {
      where.businessStatus = filters.status;
    }
    
    if (filters?.jobType) {
      where.jobType = filters.jobType;
    }

    return this.batchJobRepo.find({
      where,
      order: { createdAt: 'DESC' },
      take: filters?.limit || 50,
    });
  }

  /**
   * Retry a failed batch job.
   * 
   * Creates a new job record and enqueues it.
   * The idempotent processor will skip already-processed records.
   */
  async retryBatchJob(originalJobId: number): Promise<BatchJobEntity> {
    const originalJob = await this.getBatchJob(originalJobId);
    
    if (!originalJob) {
      throw new Error(`Batch job ${originalJobId} not found`);
    }

    this.logger.log(`Retrying batch job ${originalJobId} (${originalJob.jobName})`);

    return this.createBatchJob(
      `${originalJob.jobName} (Retry)`,
      originalJob.jobType,
      {
        chunkSize: 100,
        attempts: 3,
      },
    );
  }

  /**
   * Cancel a running batch job.
   * 
   * Note: This only updates the business status.
   * The actual BullMQ job must be cancelled separately.
   */
  async cancelBatchJob(id: number): Promise<void> {
    await this.batchJobRepo.update(id, {
      businessStatus: 'CANCELLED',
      endedAt: new Date(),
    });

    this.logger.log(`Batch job ${id} cancelled`);
  }

  /**
   * Get batch job statistics.
   */
  async getStats(): Promise<{
    total: number;
    completed: number;
    failed: number;
    processing: number;
    scheduled: number;
  }> {
    const [total, completed, failed, processing, scheduled] = await Promise.all([
      this.batchJobRepo.count(),
      this.batchJobRepo.count({ where: { businessStatus: 'COMPLETED' } }),
      this.batchJobRepo.count({ where: { businessStatus: 'FAILED' } }),
      this.batchJobRepo.count({ where: { businessStatus: 'PROCESSING' } }),
      this.batchJobRepo.count({ where: { businessStatus: 'SCHEDULED' } }),
    ]);

    return { total, completed, failed, processing, scheduled };
  }
}
