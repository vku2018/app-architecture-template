"""FastAPI middleware for API idempotency (ADR-04).

Intercepts POST/PUT/PATCH requests with Idempotency-Key header.
Returns cached response for duplicate requests within TTL window.
"""
import hashlib
import json
from typing import Callable

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp

from src.domain.models.idempotency import IdempotencyRecord
from src.domain.ports.idempotency_port import IdempotencyPort


class IdempotencyMiddleware(BaseHTTPMiddleware):
    """Middleware for API idempotency."""

    def __init__(self, app: ASGIApp, idempotency_port: IdempotencyPort):
        super().__init__(app)
        self.idempotency_port = idempotency_port

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        """Process request with idempotency check."""
        method = request.method.upper()
        
        # Only process mutating requests
        if method not in ('POST', 'PUT', 'PATCH'):
            return await call_next(request)

        # Get idempotency key from header
        idempotency_key = request.headers.get('Idempotency-Key')
        if not idempotency_key:
            return await call_next(request)

        # Read and cache request body
        body = await request.body()
        
        # Compute request hash (SHA-256 of method + path + body)
        request_hash = self._compute_hash(method, request.url.path, body)

        # Check for cached response
        cached = self.idempotency_port.get_cached(idempotency_key)
        
        if cached is not None:
            # Verify payload hash matches
            if cached.request_hash != request_hash:
                return JSONResponse(
                    status_code=409,
                    content={'error': 'Idempotency-Key already used with different payload'}
                )
            
            # Return cached response
            return Response(
                content=cached.response_body,
                status_code=cached.status_code,
                media_type='application/json'
            )

        # Process request normally
        response = await call_next(request)
        
        # Cache successful responses (2xx, 3xx)
        if 200 <= response.status_code < 400:
            # Collect response body
            response_body = b''
            async for chunk in response.body_iterator:
                response_body += chunk
            
            # Store in idempotency store
            record = IdempotencyRecord.create(
                idempotency_key=idempotency_key,
                request_hash=request_hash,
                response_body=response_body.decode('utf-8'),
                status_code=response.status_code,
                ttl_hours=24
            )
            self.idempotency_port.store(record)

            # Rebuild response with collected body
            return Response(
                content=response_body,
                status_code=response.status_code,
                headers=dict(response.headers),
                media_type=response.media_type
            )

        return response

    def _compute_hash(self, method: str, path: str, body: bytes) -> str:
        """Compute SHA-256 hash of request."""
        hasher = hashlib.sha256()
        hasher.update(method.encode('utf-8'))
        hasher.update(path.encode('utf-8'))
        if body:
            hasher.update(body)
        return hasher.hexdigest()
