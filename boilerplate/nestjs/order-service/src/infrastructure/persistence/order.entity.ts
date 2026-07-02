// infrastructure/persistence/order.entity.ts
import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  OneToMany,
  VersionColumn,
} from "typeorm";

import { OrderItemEntity } from "./order-item.entity";

@Entity("orders")
export class OrderEntity {
  @PrimaryColumn("uuid")
  id: string;

  @Column({ name: "customer_id", type: "uuid", nullable: true })
  customerId: string;

  @Column({ name: "status", type: "varchar", nullable: false })
  status: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @Column({ name: "confirmed_at", type: "timestamptz", nullable: true })
  confirmedAt: Date | null;

  @Column({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date | null;

  @VersionColumn({ name: "version", type: "int", default: 0 })
  version: number;

  // ADR-03: Batch Idempotency - track which batch job processed this order
  @Column({ name: "last_batch_run_id", type: "int", nullable: true })
  lastBatchRunId?: number;

  @Column({ name: "last_batch_run_at", type: "timestamptz", nullable: true })
  lastBatchRunAt?: Date;

  @OneToMany(() => OrderItemEntity, (item) => item.order, {
    cascade: true,
    orphanedRowAction: "delete",
  })
  items: OrderItemEntity[];
}
