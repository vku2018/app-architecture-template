// domain/ports/order-repository.port.ts
import { OrderId } from "../models/order-id.value-object";
import { Order } from "../models/order.aggregate";
import { OrderStatus } from "../models/order-status.enum";

export interface OrderRepositoryPort {
  save(order: Order): Promise<void>;
  findById(id: OrderId): Promise<Order | null>;
  findAll(options?: {
    skip?: number;
    take?: number;
    sort?: { field: string; direction: "ASC" | "DESC" };
    status?: OrderStatus;
  }): Promise<Order[]>;
  countAll(): Promise<number>;
}
