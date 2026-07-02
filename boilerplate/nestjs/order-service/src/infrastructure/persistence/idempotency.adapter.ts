import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { IdempotencyKeyEntity } from '../persistence/idempotency-key.entity';
import { IdempotencyPort } from '../../domain/ports/idempotency.port';
import { IdempotencyRecord, createIdempotencyRecord } from '../../domain/models/idempotency-record.model';

/**
 * TypeORM adapter for idempotency key operations.
 */
@Injectable()
export class TypeOrmIdempotencyAdapter extends IdempotencyPort {
  constructor(
    @InjectRepository(IdempotencyKeyEntity)
    private readonly repository: Repository<IdempotencyKeyEntity>,
  ) {
    super();
  }

  async getCached(idempotencyKey: string): Promise<IdempotencyRecord | null> {
    const now = new Date();
    const entity = await this.repository.findOne({
      where: {
        idempotencyKey,
        expiresAt: LessThan(now),
      },
    });

    if (!entity || entity.isExpired()) {
      return null;
    }

    return createIdempotencyRecord(
      entity.idempotencyKey,
      entity.requestHash,
      entity.responseBody,
      entity.statusCode,
      24, // TTL already encoded in expiresAt
    );
  }

  async store(record: IdempotencyRecord): Promise<void> {
    const entity = this.repository.create({
      idempotencyKey: record.idempotencyKey,
      requestHash: record.requestHash,
      responseBody: record.responseBody,
      statusCode: record.statusCode,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
    });

    await this.repository.save(entity);
  }

  async cleanupExpired(): Promise<number> {
    const now = new Date();
    const result = await this.repository.delete({
      expiresAt: LessThan(now),
    });

    return result.affected || 0;
  }
}
