import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { IdempotencyPort } from '../../domain/ports/idempotency.port';
import { createIdempotencyRecord } from '../../domain/models/idempotency-record.model';

/**
 * Fastify request interface (extends Express for compatibility).
 */
interface FastifyRequest {
  body?: any;
  headers: any;
  method: string;
  url: string;
}

/**
 * Interceptor for API idempotency (ADR-04).
 * Intercepts POST/PUT/PATCH requests with Idempotency-Key header.
 * Returns cached response for duplicate requests within TTL window.
 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly idempotencyPort: IdempotencyPort) {}

  async intercept(
    context: ExecutionContext,
    next: CallHandler<any>,
  ): Promise<Observable<any>> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const method = request.method.toUpperCase();

    // Only process mutating requests
    if (!['POST', 'PUT', 'PATCH'].includes(method)) {
      return next.handle();
    }

    // Get idempotency key from header
    const idempotencyKey = request.headers['idempotency-key'];
    if (!idempotencyKey) {
      return next.handle();
    }

    // Compute request hash (SHA-256 of method + URL + body)
    const requestBody = request.body || {};
    const requestHash = this.computeHash(
      method,
      request.url,
      JSON.stringify(requestBody),
    );

    // Check for cached response
    const cached = await this.idempotencyPort.getCached(idempotencyKey);

    if (cached) {
      // Verify payload hash matches
      if (cached.requestHash !== requestHash) {
        // Return 409 Conflict
        const response = context.switchToHttp().getResponse();
        response.status(409).send({
          statusCode: 409,
          message: 'Idempotency-Key already used with different payload',
        });
        return new Observable();
      }

      // Return cached response
      const httpResponse = context.switchToHttp().getResponse();
      httpResponse.status(cached.statusCode).send(JSON.parse(cached.responseBody));
      return new Observable();
    }

    // Process request normally and cache response
    const httpResponse = context.switchToHttp().getResponse();
    return next.handle().pipe(
      tap(async (data) => {
        // Cache successful responses (2xx, 3xx)
        const statusCode = httpResponse?.statusCode || 200;
        if (statusCode >= 200 && statusCode < 400) {
          const record = createIdempotencyRecord(
            idempotencyKey,
            requestHash,
            JSON.stringify(data),
            statusCode,
            24,
          );
          await this.idempotencyPort.store(record);
        }
      }),
    );
  }

  private computeHash(method: string, url: string, body: string): string {
    const crypto = require('crypto');
    const hash = crypto.createHash('sha256');
    hash.update(method);
    hash.update(url);
    if (body) {
      hash.update(body);
    }
    return hash.digest('hex');
  }
}
