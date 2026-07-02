// application/usecases/place-order.use-case.impl.ts
import { Injectable, Inject } from "@nestjs/common";
import { Decimal } from "decimal.js";
import { v4 as uuidv4 } from "uuid";

import { OrderId } from "@domain/models/order-id.value-object";
import { OrderItem } from "@domain/models/order-item.value-object";
import { Order } from "@domain/models/order.aggregate";
import { OrderRepositoryPort } from "@domain/ports/order-repository.port";
import { IEventPublisher } from "@domain/ports/event-publisher.port";
import { OrderPlaced } from "@domain/events/order-placed.event";

import { PlaceOrderUseCase } from "./place-order.use-case.interface";
import { OrderResponseDto } from "../dtos/order-response.dto";
import { PlaceOrderDto } from "../dtos/place-order.dto";

@Injectable()
export class PlaceOrderUseCaseImpl implements PlaceOrderUseCase {
  constructor(
    @Inject("OrderRepositoryPort")
    private readonly orderRepository: OrderRepositoryPort,
    @Inject("IEventPublisher")
    private readonly eventPublisher: IEventPublisher,
  ) {}

  async execute(dto: PlaceOrderDto): Promise<OrderResponseDto> {
    const correlationId = uuidv4(); // Generate correlation ID for tracing

    const items = dto.items.map(
      (item) =>
        new OrderItem(
          item.productId,
          item.quantity,
          new Decimal(item.unitPrice),
        ),
    );

    const order = new Order(new OrderId(uuidv4()), dto.customerId, items);
    const confirmedOrder = order.confirm();

    await this.orderRepository.save(confirmedOrder);

    // Emit domain event with correlation ID
    const orderPlacedEvent = new OrderPlaced(
      confirmedOrder.id,
      confirmedOrder.totalAmount().toString(),
      correlationId,
    );
    await this.eventPublisher.publish(orderPlacedEvent);

    return {
      orderId: confirmedOrder.id.value,
      status: confirmedOrder.status,
      totalAmount: confirmedOrder.totalAmount().toString(),
      createdAt: confirmedOrder.createdAt,
    };
  }
}
