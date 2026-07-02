import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

/**
 * Adds correlation_id column to outbox_events table for distributed tracing.
 *
 * Standard §2.7 (Domain Events) — include correlation ID
 * Standard §8.1 (Distributed Tracing) — trace outbox events back to originating request
 */
export class AddCorrelationIdToOutboxEvents1718900000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      "outbox_events",
      new TableColumn({
        name: "correlation_id",
        type: "varchar",
        length: "100",
        isNullable: true,
        comment: "Correlation ID from originating HTTP request for distributed tracing",
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn("outbox_events", "correlation_id");
  }
}
