/**
 * API Contract-Driven Types (Standard §4)
 * 
 * These types are AUTO-GENERATED from the backend OpenAPI spec.
 * DO NOT EDIT MANUALLY.
 * 
 * To regenerate:
 *   1. Ensure backend is running at http://localhost:8000
 *   2. Run: npm run generate:api-types
 *   3. Commit the generated file
 * 
 * CI Gate:
 *   - `npm run check:api-types` fails if spec has drifted
 *   - PRs blocked if generated types are out of sync
 */

// Placeholder until backend OpenAPI spec is available
// This file will be overwritten by: npx openapi-typescript -c openapi-ts.config.json

export interface ApiHealth {
  status: 'healthy' | 'unhealthy'
  timestamp: string
  version: string
}

export interface ApiError {
  statusCode: number
  message: string
  correlationId?: string
  details?: Record<string, string>
}

// Auth endpoints
export interface LoginRequest {
  username: string
  password: string
}

export interface RegisterRequest {
  username: string
  email: string
  password: string
}

export interface User {
  id: string
  username: string
  email: string
  createdAt: string
  updatedAt?: string
}

export interface Tokens {
  accessToken: string
  refreshToken: string
  expiresAt: string
}

export interface LoginResponse extends Tokens {
  user: User
}

export interface RegisterResponse extends User {}

// Orders endpoints
export interface OrderItem {
  productId: string
  productName: string
  quantity: number
  unitPrice: number
}

export interface Order {
  id: string
  customerId: string
  status: 'Pending' | 'Shipped' | 'Delivered' | 'Cancelled'
  items: OrderItem[]
  total: number
  createdAt: string
  updatedAt?: string
}

export interface OrdersResponse {
  data: Order[]
  totalCount: number
  page: number
  pageSize: number
}

export interface CreateOrderRequest {
  customerId: string
  items: Array<{
    productId: string
    quantity: number
  }>
}

export interface CreateOrderResponse extends Order {}

// Pagination
export interface PaginationParams {
  page?: number
  size?: number
  sort?: string
  direction?: 'asc' | 'desc'
}

// Re-export for backward compatibility
export type {
  User as AuthUser,
  LoginRequest as LoginCredentials,
  RegisterRequest as RegisterCredentials,
  Order as OrderEntity,
  OrdersResponse as OrdersListResponse,
}
