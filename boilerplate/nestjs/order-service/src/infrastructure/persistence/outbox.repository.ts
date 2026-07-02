import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { OutboxEvent } from "../persistence/outbox-event.entity";

/**
 * Outbox repository for transactional event persistence.
 * 
 * Used by application services to write domain events to the outbox table
 * within the same database transaction as the business logic.
 */
@Injectable()
export class OutboxRepository {
  constructor(
    @InjectRepository(OutboxEvent)
    private readonly repository: Repository<OutboxEvent>,
  ) {}

  /**
   * Persist a domain event to the outbox table.
   * Must be called within a transaction.
   */
  async persist(eventData: {
    aggregateType: string;
    aggregateId: string;
    eventType: string;
    payload: Record<string, unknown>;
    correlationId?: string;
  }): Promise<OutboxEvent> {
    const event = this.repository.create({
      aggregateType: eventData.aggregateType,
      aggregateId: eventData.aggregateId,
      eventType: eventData.eventType,
      payload: eventData.payload,
      correlationId: eventData.correlationId,
      status: "PENDING",
      retryCount: 0,
    });

    return await this.repository.save(event);
  }

  /**
   * Persist multiple events atomically.
   * Must be called within a transaction.
   */
  async persistAll(events: Array<{
    aggregateType: string;
    aggregateId: string;
    eventType: string;
    payload: Record<string, unknown>;
    correlationId?: string;
  }>): Promise<OutboxEvent[]> {
    const entities = events.map((eventData) =>
      this.repository.create({
        aggregateType: eventData.aggregateType,
        aggregateId: eventData.aggregateId,
        eventType: eventData.eventType,
        payload: eventData.payload,
        correlationId: eventData.correlationId,
        status: "PENDING",
        retryCount: 0,
      }),
    );

    return await this.repository.save(entities);
  }
}
