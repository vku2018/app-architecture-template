import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

/**
 * Migration to create idempotency_keys table (ADR-04).
 */
export class CreateIdempotencyKeysTable1720000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'idempotency_keys',
        columns: [
          {
            name: 'id',
            type: 'bigint',
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          {
            name: 'idempotency_key',
            type: 'varchar',
            length: '255',
            isUnique: true,
            isNullable: false,
          },
          {
            name: 'request_hash',
            type: 'varchar',
            length: '64',
            isNullable: false,
          },
          {
            name: 'response_body',
            type: 'text',
            isNullable: false,
          },
          {
            name: 'status_code',
            type: 'int',
            isNullable: false,
          },
          {
            name: 'created_at',
            type: 'timestamp',
            default: 'CURRENT_TIMESTAMP',
            isNullable: false,
          },
          {
            name: 'expires_at',
            type: 'timestamp',
            isNullable: false,
          },
        ],
      }),
      true,
    );

    // Create indexes
    await queryRunner.createIndex(
      'idempotency_keys',
      new TableIndex({
        name: 'ix_idempotency_keys_lookup',
        columnNames: ['idempotency_key', 'expires_at'],
      }),
    );

    await queryRunner.createIndex(
      'idempotency_keys',
      new TableIndex({
        name: 'ix_idempotency_keys_cleanup',
        columnNames: ['expires_at'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('idempotency_keys');
  }
}
