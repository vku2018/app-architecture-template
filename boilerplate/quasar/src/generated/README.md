# API Contract-Driven Types (Standard §4)

This directory contains **auto-generated** TypeScript types from the backend OpenAPI specification.

## Directory Structure

```
src/generated/
├── api.ts              # Auto-generated from OpenAPI spec
└── README.md           # This file
```

## Generation

Types are generated using [`openapi-typescript`](https://openapi-ts.dev/):

```bash
# Generate from running backend
npm run generate:api-types

# Generate from specific backend URL
API_BASE_URL=http://api.example.com npm run generate:api-types

# Generate from static OpenAPI file
npx openapi-typescript ./backend-spec.yaml -o src/generated/api.ts
```

## CI Gate

Before merging, ensure types are in sync:

```bash
npm run check:api-types
```

This script:
1. Fetches the current OpenAPI spec from the backend
2. Generates types to a temp file
3. Compares with committed `api.ts`
4. **Fails CI** if they differ (spec drift detected)

## Usage

```typescript
import type { 
  User, 
  LoginRequest, 
  LoginResponse,
  Order,
  OrdersResponse 
} from '@/generated/api'

// Use in composables
async function login(credentials: LoginRequest): Promise<LoginResponse> {
  const response = await api.post('/auth/login', credentials)
  return response.data
}
```

## Standards Compliance

- ✅ **Standard §4**: Frontend types generated from backend OpenAPI spec
- ✅ **CI Gate**: `check:api-types.sh` prevents merge on spec drift
- ✅ **Single Source of Truth**: Backend spec is authoritative
- ✅ **Type Safety**: Compile-time guarantee that frontend matches backend

## Manual Types (Fallback)

If the backend doesn't have OpenAPI yet, manual types in `entities/*/model/` serve as the temporary source of truth. Once OpenAPI is available:

1. Run `npm run generate:api-types`
2. Update imports to use `@/generated/api`
3. Remove duplicate manual types

## Troubleshooting

**"Cannot fetch OpenAPI spec"**
- Ensure backend is running at `http://localhost:8000`
- Check that `/v3/api-docs` endpoint returns valid JSON

**"Types are out of sync"**
- Run `npm run generate:api-types`
- Commit the updated `src/generated/api.ts`

**"Import errors"**
- Generated types use relative paths: `import type { User } from './api'`
- For backward compatibility, re-export from `entities/*/model/`
