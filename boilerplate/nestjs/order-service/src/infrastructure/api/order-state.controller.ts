import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  BadRequestException,
  Inject,
} from "@nestjs/common";

import { OrderEvent } from "@domain/models/order-event.enum";
import { OrderId } from "@domain/models/order-id.value-object";
import { OrderRepositoryPort } from "@domain/ports/order-repository.port";

import { SecurityAuditLogger } from "@infrastructure/logging/security-audit-logger.service";

@Controller("api/v1/orders/:orderId/state")
export class OrderStateController {
  constructor(
    @Inject("OrderRepositoryPort")
    private readonly orderRepo: OrderRepositoryPort,
    @Inject(SecurityAuditLogger)
    private readonly auditLogger: SecurityAuditLogger,
  ) {}

  @Get()
  async getState(
    @Param("orderId") orderId: string,
  ): Promise<{ state: string; allowedEvents: string[] }> {
    const order = await this.orderRepo.findById(new OrderId(orderId));
    if (!order) {
      throw new BadRequestException("Order not found");
    }
    return {
      state: order.status,
      allowedEvents: this.getAllowedEvents(order.status),
    };
  }

  @Post()
  async triggerEvent(
    @Param("orderId") orderId: string,
    @Body("event") eventStr: string,
  ): Promise<{ state: string }> {
    const order = await this.orderRepo.findById(new OrderId(orderId));
    if (!order) {
      throw new BadRequestException("Order not found");
    }

    const event = eventStr as OrderEvent;
    const updatedOrder = this.applyEvent(order, event);

    await this.orderRepo.save(updatedOrder);

    this.auditLogger.logSensitiveDataAccess("system", "order-state", orderId);

    return { state: updatedOrder.status };
  }

  /**
   * Apply event to order using immutable aggregate methods.
   * This ensures all state transitions go through domain validation.
   */
  private applyEvent(order: any, event: OrderEvent): any {
    switch (event) {
      case OrderEvent.CONFIRM_PAYMENT:
        return order.confirm();
      case OrderEvent.CANCEL_ORDER:
        return order.cancel();
      case OrderEvent.START_PROCESSING:
        return order.startProcessing();
      case OrderEvent.SHIP_ORDER:
        return order.ship();
      case OrderEvent.DELIVER_ORDER:
        return order.deliver();
      case OrderEvent.COMPLETE_ORDER:
        return order.complete();
      case OrderEvent.INITIATE_RETURN:
        return order.initiateReturn();
      case OrderEvent.PROCESS_REFUND:
        return order.processRefund();
      default:
        throw new BadRequestException(`Unknown event: ${event}`);
    }
  }

  /**
   * Get allowed events for current state.
   */
  private getAllowedEvents(status: string): string[] {
    const eventMap: Record<string, string[]> = {
      PENDING: [OrderEvent.CONFIRM_PAYMENT, OrderEvent.CANCEL_ORDER],
      CONFIRMED: [OrderEvent.START_PROCESSING, OrderEvent.CANCEL_ORDER],
      PROCESSING: [OrderEvent.SHIP_ORDER, OrderEvent.CANCEL_ORDER],
      SHIPPED: [OrderEvent.DELIVER_ORDER],
      DELIVERED: [OrderEvent.COMPLETE_ORDER, OrderEvent.INITIATE_RETURN],
      COMPLETED: [],
      CANCELLED: [],
      RETURNED: [OrderEvent.PROCESS_REFUND],
      REFUNDED: [],
    };
    return eventMap[status] || [];
  }
}
