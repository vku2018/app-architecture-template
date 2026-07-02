---
name: "Frontend Boilerplate Coding Guide"
type: "Standard"
version: "2.0"
status: "Active"
owner: "@architecture-team"
---

# Frontend Boilerplate Coding Guide

> **Purpose**: This file is the developer's quick-reference for the React + TypeScript frontend boilerplate. Every code change must be producible from and auditable against this verified frontend boilerplate.

> **Rule**: If your PR pattern is not already demonstrated here, add it to the boilerplate first, then copy it into your feature.

> **Note**: For backend API specifications and shared architecture principles, see the main [`AGENTS.md`](../../../AGENTS.md) at the project root.

> Stack: **React 18 + TypeScript + Tailwind CSS + Vite + Redux Toolkit**
> Architecture: **Clean Architecture + Domain-Driven Design**

---

## 1. Frontend Quick Reference

### 1.1 Golden Rules

- **No `any` type anywhere** - Every prop, function parameter, and variable must have an explicit type
- **Functional components with hooks only** - No class components
- **Zone of control** - Each component should have a clear responsibility boundary
- **Tailwind CSS > custom CSS** - Prefer Tailwind utility classes over custom CSS whenever possible
- **State management via Redux Toolkit** - Use Redux Toolkit for global state, local `useState` for component-local state
- **No side effects in render** - All side effects (API calls, subscriptions) should be in hooks or effects
- **Immutable state updates** - Never mutate state directly; always return new references

### 1.2 Naming Conventions

| Scope | Convention | Example |
|-------|-----------|---------|
| React components | PascalCase | `OrderList.tsx`, `UserProfile.tsx` |
| Hooks | useCamelCase | `useOrders.ts`, `useAuth.ts` |
| TypeScript types | PascalCase | `Order.ts`, `CreateOrderCommand.ts` |
| Interfaces | PascalCase (no I prefix) | `OrderPayload` |
| Functions | camelCase | `fetchOrders`, `formatCurrency` |
| Constants | UPPER_SNAKE_CASE | `API_TIMEOUT`, `MAX_RETRY_COUNT` |
| Event handlers | onClick/onChange/onSubmit | `handleClick`, `handleChange` |
| State variables | useCamelCase | `isLoading`, `isFormValid` |

### 1.3 Project Structure

```
boilerplate/reactjs/
├── src/
│   ├── app/                 # Providers, router, store (Redux Toolkit)
│   ├── pages/               # Route-level page components (container)
│   ├── features/            # Feature slices (model, ui, api)
│   ├── entities/            # Domain types
│   ├── shared/              # UI kit, utilities, lib, api
│   ├── styles/              # Global styles (Tailwind)
│   └── tests/               # Vitest + Playwright
├── tests/                   # Unit tests (Vitest)
├── e2e/                     # End-to-end tests (Playwright)
├── storybook/               # Storybook configuration
├── .eslintrc.json
├── tsconfig.json
├── vite.config.ts
└── package.json
```

### 1.4 Clean Architecture Mapping

The frontend follows Clean Architecture principles with these layer mappings:

| Architecture Layer | Frontend Directory | Description |
|-------------------|-------------------|-------------|
| Domain | `entities/` | Pure domain interfaces, value objects, models |
| Application | `features/` | Business logic, use cases, state management (Redux slices) |
| Infrastructure | `shared/api/` | API clients, external integrations, side effects |
| Presentation | `pages/`, `shared/ui/` | UI components, route handlers |

**Import Rules:**
- `entities/` - Pure, no dependencies on other layers
- `features/` - Can import from `entities/`, but NOT from `pages/`
- `shared/api/` - Can import from `entities/` only (no business logic)
- `pages/` - Can import from `features/`, `entities/`, `shared/`
- `shared/ui/` - Can import from `entities/` only

### 1.5 State Management Pattern

Use Redux Toolkit for global state with type-safe slices:

```typescript
// features/orders/ordersSlice.ts
import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { Order } from '@/entities/order/types';

interface OrdersState {
  items: Order[];
  loading: boolean;
  error: string | null;
}

const initialState: OrdersState = {
  items: [],
  loading: false,
  error: null,
};

const ordersSlice = createSlice({
  name: 'orders',
  initialState,
  reducers: {
    setOrders: (state, action: PayloadAction<Order[]>) => {
      state.items = action.payload;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload;
    },
    setError: (state, action: PayloadAction<string | null>) => {
      state.error = action.payload;
    },
  },
});

export const { setOrders, setLoading, setError } = ordersSlice.actions;
export default ordersSlice.reducer;
```

---

## 2. Code Templates

### 2.1 Clean Architecture Hook Pattern

```typescript
// hooks/use Orders.ts
import { useState, useCallback } from 'react';
import apiClient from '@src/services/apiClient';
import { Order } from '@src/types/Order';

interface UseOrdersReturn {
  orders: Order[];
  loading: boolean;
  error: Error | null;
  refresh: () => void;
}

const useOrders = (): UseOrdersReturn => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await apiClient.get<Order[]>('/orders');
      setOrders(response.data);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error'));
    } finally {
      setLoading(false);
    }
  }, []);

  return { orders, loading, error, refresh: fetchOrders };
};

export default useOrders;
```

### 2.2 Presentational Component

```typescript
// shared/ui/OrderList.tsx
import React from 'react';
import { Order } from '@/entities/order/types';

interface OrderListProps {
  orders: Order[];
  loading: boolean;
  error: Error | null;
}

const OrderList: React.FC<OrderListProps> = ({ orders, loading, error }) => {
  if (error) return <div className="text-red-600">{error.message}</div>;
  if (loading) return <div className="animate-pulse">Loading...</div>;
  if (!orders.length) return <div className="text-gray-500">No orders found</div>;

  return (
    <div className="space-y-4">
      {orders.map((order) => (
        <OrderItem key={order.id} order={order} />
      ))}
    </div>
  );
};

export default OrderList;
```

### 2.3 Container Page Component

```typescript
// pages/OrdersPage.tsx
import React from 'react';
import { useAppSelector, useAppDispatch } from '@/app/hooks';
import { selectOrders, selectLoading, selectError } from '@/features/orders/selectors';
import OrderList from '@/shared/ui/OrderList';

const OrdersPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const orders = useAppSelector(selectOrders);
  const loading = useAppSelector(selectLoading);
  const error = useAppSelector(selectError);

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Orders</h1>
      <OrderList orders={orders} loading={loading} error={error} />
    </div>
  );
};

export default OrdersPage;
```

### 2.4 TypeScript Type Definitions

```typescript
// types/Order.ts
export interface OrderItem {
  productId: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
}

export interface Order {
  id: string;
  customerId: string;
  items: OrderItem[];
  totalAmount: number;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  createdAt: string;
  updatedAt?: string;
}

export interface CreateOrderCommand {
  customerId: string;
  items: OrderItem[];
}
```

---

## 3. Architecture Audit Checklist

Before merging a PR, verify:

- [ ] **No `any` types** - All TypeScript files pass `strict` mode
- [ ] **Component patterns** - All components are functional with hooks
- [ ] **State management** - Global state in `store/`, local in components
- [ ] **Layer dependencies** - Import paths follow Clean Architecture
- [ ] **Type safety** - All props have explicit interfaces
- [ ] **Tailwind CSS** - Using Tailwind utility classes instead of custom CSS
- [ ] **Hooks naming** - Custom hooks follow `use*` convention
- [ ] **API services** - All network calls in `services/`, not in components/hooks
- [ ] **Tests** - Unit tests pass, E2E tests pass
- [ ] **Documentation** - Storybook stories added for new components

---

## 4. Standards Index

| Topic | Document | When to Read |
|-------|----------|--------------|
| Frontend Architecture | This file | Developing frontend features |
| Backend API Standards | `../../AGENTS.md` | Integrating with backend |
| Git Workflow | Project docs | Creating PRs |
| Deployment | Project docs | Releasing |

---

## 5. Project-Specific Notes

### 5.1 API Integration

All API calls go through the `apiClient` in `services/`:

```typescript
// services/apiClient.ts
import axios from 'axios';

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});
```

### 5.2 Environment Variables

Create `.env.local` for development:

```env
VITE_API_BASE_URL=http://localhost:8080/api/v1
```

### 5.3 Building

```bash
npm run build          # Build for production
npm run preview        # Preview production build
npm run lint           # Run ESLint
npm run test           # Run unit tests
npm run test:coverage  # Run tests with coverage
```

---

*Living document. Update as frontend patterns evolve.*

---

## 6. AI Agent Tooling (Frontend)

### Serena MCP for TypeScript/React

```bash
# Find React components
find_symbol(query: "OrderList", kind: "function")

# Find custom hooks
find_symbol(query: "useOrders", kind: "function")

# Find all usages of a component
find_referencing_symbols(symbol: "OrderList")

# Find type/interface definitions
find_symbol(query: "Order", kind: "interface")

# Get file structure overview
get_symbols_overview(file: "src/components/OrderList.tsx")

# Safe rename (updates imports and JSX usage)
rename_symbol(symbol: "OldComponent", newName: "NewComponent")
```

### Context-Mode for Frontend Patterns

```python
# Find frontend architecture patterns
ctx_search(queries: ["feature-sliced design"], source: "frontend-boilerplate")
ctx_search(queries: ["React Query useQuery pattern"])
ctx_search(queries: ["Redux Toolkit slice pattern"])
ctx_search(queries: ["Tailwind CSS utility classes"])
ctx_search(queries: ["TypeScript strict mode rules"])
```

### Reasoning Tools for Frontend Architecture

Use `clarify` for ambiguous decisions, `delegate_task` for parallel analysis, and `ctx_search` for pattern discovery. Break multi-step reasoning into explicit tool calls rather than monolithic prompts.

### Superpowers Skills for Frontend Development

| Task | Skill | Command |
|------|-------|---------|
| Plan frontend feature | `writing-plans` | "Let's plan this OrderList feature" |
| Write React tests | `test-driven-development` | "Write tests for OrderList component" |
| Debug TypeScript error | `systematic-debugging` | "TypeScript type error" |
| Before commit | `verification-before-completion` | "Ready to commit" |
| Code review | `requesting-code-review` | "Review this component" |

### Frontend Pre-Commit Checklist (AI Agents)

**MANDATORY - Run before claiming frontend tasks complete:**

```bash
# 1. Run dependency cruiser (architecture validation)
npm run depcruise

# 2. Type checking
npm run type-check

# 3. Run unit tests
npm test

# 4. Run E2E tests (if pages changed)
npm run test:e2e

# 5. Linting
npm run lint

# 6. Check for 'any' types
grep -r ": any" src/ && exit 1
```

**AI Agent Responsibility:** Use Superpowers `verification-before-completion` to enforce this checklist.

---

## 7. Architecture Audit Checklist (Frontend)

**MANDATORY for EVERY Frontend PR:**

### Type Safety

- [ ] No `any` types anywhere (strict TypeScript)
- [ ] All props have explicit interfaces
- [ ] All function return types declared
- [ ] Using TypeScript utility types (`Partial`, `Pick`, `Omit`)

### Component Patterns

- [ ] All components are functional (no class components)
- [ ] Using hooks for state and effects
- [ ] Custom hooks follow `use*` naming convention
- [ ] Components have single responsibility

### State Management

- [ ] Global state in Redux slices (`features/*/slice.ts`)
- [ ] Local state in components (`useState`)
- [ ] No business logic in components (moved to hooks)
- [ ] Immutable state updates

### Layer Dependencies

- [ ] `types/` - Pure, no dependencies
- [ ] `hooks/` - Can import from `types/` and `store/`
- [ ] `services/` - Can import from `types/` only
- [ ] `components/` - Can import from `types/`, `hooks/`, `services/`
- [ ] No circular dependencies

### UI/UX

- [ ] Using Tailwind utility classes (not custom CSS)
- [ ] Responsive design considered
- [ ] Accessibility (ARIA labels, keyboard navigation)
- [ ] Loading states and error handling

### Testing

- [ ] TDD followed (tests written first)
- [ ] Unit tests for components (Vitest)
- [ ] Unit tests for hooks
- [ ] E2E tests for pages (Playwright)
- [ ] Storybook stories for new components

### Pre-Commit Commands

```bash
# Run dependency cruiser
npm run depcruise

# Type check
npm run type-check

# Run tests
npm test

# Lint
npm run lint

# Check for any types
grep -r ": any" src/ && exit 1
```

**VIOLATION = REJECT**: Fix before committing.
