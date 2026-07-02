// domain/models/order.aggregate.ts
import { Decimal } from "decimal.js";

import { OrderId } from "./order-id.value-object";
import { OrderItem } from "./order-item.value-object";
import { OrderStatus } from "./order-status.enum";
import { DomainException } from "../exceptions/domain.exception";

const VALID_TRANSITIONS: Record<OrderStatus, Set<OrderStatus>> = {
  [OrderStatus.PENDING]: new Set([
    OrderStatus.CONFIRMED,
    OrderStatus.CANCELLED,
  ]),
  [OrderStatus.CONFIRMED]: new Set([
    OrderStatus.PROCESSING,
    OrderStatus.CANCELLED,
  ]),
  [OrderStatus.PROCESSING]: new Set([
    OrderStatus.SHIPPED,
    OrderStatus.CANCELLED,
  ]),
  [OrderStatus.SHIPPED]: new Set([OrderStatus.DELIVERED]),
  [OrderStatus.DELIVERED]: new Set([OrderStatus.COMPLETED, OrderStatus.RETURNED]),
  [OrderStatus.CANCELLED]: new Set(),
  [OrderStatus.COMPLETED]: new Set(),
  [OrderStatus.RETURNED]: new Set([OrderStatus.REFUNDED]),
  [OrderStatus.REFUNDED]: new Set(),
};

export class Order {
  readonly id: OrderId;
  readonly customerId: string;
  readonly items: OrderItem[];
  readonly status: OrderStatus;
  readonly createdAt: Date;
  readonly confirmedAt: Date | null;
  readonly deletedAt: Date | null;
  readonly version: number;

  constructor(
    id: OrderId,
    customerId: string,
    items: OrderItem[],
    status: OrderStatus = OrderStatus.PENDING,
    createdAt: Date = new Date(),
    confirmedAt: Date | null = null,
    deletedAt: Date | null = null,
    version: number = 0,
  ) {
    if (!items || items.length === 0) {
      throw new DomainException("Order must have at least one item");
    }
    if (!customerId || customerId.trim() === "") {
      throw new DomainException("Order must have a valid customer ID");
    }
    this.id = id;
    this.customerId = customerId;
    this.items = [...items];
    this.status = status;
    this.createdAt = createdAt;
    this.confirmedAt = confirmedAt;
    this.deletedAt = deletedAt;
    this.version = version;
  }

  confirm(): Order {
    this.assertCanTransitionTo(OrderStatus.CONFIRMED);
    return new Order(
      this.id,
      this.customerId,
      this.items,
      OrderStatus.CONFIRMED,
      this.createdAt,
      this.confirmedAt,
      this.deletedAt,
      this.version,
    );
  }

  cancel(): Order {
    this.assertCanTransitionTo(OrderStatus.CANCELLED);
    return new Order(
      this.id,
      this.customerId,
      this.items,
      OrderStatus.CANCELLED,
      this.createdAt,
      this.confirmedAt,
      this.deletedAt,
      this.version,
    );
  }

  softDelete(): Order {
    if (this.deletedAt !== null) {
      throw new DomainException(`Order ${this.id.value} is already deleted`);
    }
    return new Order(
      this.id,
      this.customerId,
      this.items,
      this.status,
      this.createdAt,
      this.confirmedAt,
      new Date(),
      this.version,
    );
  }

  startProcessing(): Order {
    this.assertCanTransitionTo(OrderStatus.PROCESSING);
    return new Order(
      this.id,
      this.customerId,
      this.items,
      OrderStatus.PROCESSING,
      this.createdAt,
      this.confirmedAt,
      this.deletedAt,
      this.version,
    );
  }

  ship(): Order {
    this.assertCanTransitionTo(OrderStatus.SHIPPED);
    return new Order(
      this.id,
      this.customerId,
      this.items,
      OrderStatus.SHIPPED,
      this.createdAt,
      this.confirmedAt,
      this.deletedAt,
      this.version,
    );
  }

  deliver(): Order {
    this.assertCanTransitionTo(OrderStatus.DELIVERED);
    return new Order(
      this.id,
      this.customerId,
      this.items,
      OrderStatus.DELIVERED,
      this.createdAt,
      this.confirmedAt,
      this.deletedAt,
      this.version,
    );
  }

  complete(): Order {
    this.assertCanTransitionTo(OrderStatus.COMPLETED);
    return new Order(
      this.id,
      this.customerId,
      this.items,
      OrderStatus.COMPLETED,
      this.createdAt,
      this.confirmedAt,
      this.deletedAt,
      this.version,
    );
  }

  initiateReturn(): Order {
    this.assertCanTransitionTo(OrderStatus.RETURNED);
    return new Order(
      this.id,
      this.customerId,
      this.items,
      OrderStatus.RETURNED,
      this.createdAt,
      this.confirmedAt,
      this.deletedAt,
      this.version,
    );
  }

  processRefund(): Order {
    this.assertCanTransitionTo(OrderStatus.REFUNDED);
    return new Order(
      this.id,
      this.customerId,
      this.items,
      OrderStatus.REFUNDED,
      this.createdAt,
      this.confirmedAt,
      this.deletedAt,
      this.version,
    );
  }

  totalAmount(): Decimal {
    return this.items.reduce(
      (sum, item) => sum.plus(item.totalPrice()),
      new Decimal(0),
    );
  }

  private assertCanTransitionTo(target: OrderStatus): void {
    const allowed = VALID_TRANSITIONS[this.status];
    if (!allowed || !allowed.has(target)) {
      throw new DomainException(
        `Cannot transition from ${this.status} to ${target}`,
      );
    }
  }
}
