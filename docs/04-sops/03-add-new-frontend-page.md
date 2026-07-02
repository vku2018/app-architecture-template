---
name: "SOP: Add New Frontend Page"
type: "Guideline"
version: "1.0"
status: "Active"
owner: "@architecture-team"
---

# SOP: Add New Frontend Page

## Trigger

Adding a new React page component with routing, API integration, and state management.

## Files & Locations

### Frontend (boilerplate/reactjs)

| File | Path | Purpose |
|------|------|---------|
| TypeScript Types | `src/types/{Name}.ts` | Interface definitions |
| API Service | `src/services/{name}.ts` | HTTP client methods |
| Hook | `src/hooks/use{Name}.ts` | Custom React hook |
| Component | `src/components/{Name}List.tsx` | Presentational component |
| Page | `src/pages/{Name}Page.tsx` | Route-level page |
| Route Config | `src/App.tsx` | Add route entry |
| Test | `src/tests/{name}.test.tsx` | Component tests |

## Procedure

### 1. Create TypeScript Types

```typescript
// src/types/ProductName.ts
export interface ProductName {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateProductNameRequest {
  name: string;
  description: string;
}

export interface ProductNameResponse {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}
```

### 2. Create API Service

```typescript
// src/services/productName.ts
import { apiClient, ApiResponse } from './apiClient';
import {
  ProductName,
  ProductNameResponse,
  CreateProductNameRequest
} from '@src/types/ProductName';

const API_PATH = '/product-names';

export const productNameService = {
  async getAll(): Promise<ProductName[]> {
    const response = await apiClient.get<ApiResponse<ProductName[]>>(API_PATH);
    return response.data.data || [];
  },

  async getById(id: string): Promise<ProductName> {
    const response = await apiClient.get<ApiResponse<ProductNameResponse>>(`${API_PATH}/${id}`);
    return response.data.data!;
  },

  async create(request: CreateProductNameRequest): Promise<ProductName> {
    const response = await apiClient.post<ApiResponse<ProductNameResponse>>(API_PATH, request);
    return response.data.data!;
  },

  async update(id: string, request: CreateProductNameRequest): Promise<ProductName> {
    const response = await apiClient.put<ApiResponse<ProductNameResponse>>(`${API_PATH}/${id}`, request);
    return response.data.data!;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`${API_PATH}/${id}`);
  }
};
```

### 3. Create Hook

```typescript
// src/hooks/useProductName.ts
import { useState, useCallback } from 'react';
import { productNameService } from '@src/services/productName';
import { ProductName, CreateProductNameRequest } from '@src/types/ProductName';

interface UseProductNameReturn {
  productNames: ProductName[];
  loading: boolean;
  error: Error | null;
  create: (request: CreateProductNameRequest) => Promise<void>;
  refresh: () => void;
}

const useProductName = (): UseProductNameReturn => {
  const [productNames, setProductNames] = useState<ProductName[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchProductNames = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await productNameService.getAll();
      setProductNames(data);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Unknown error occurred'));
    } finally {
      setLoading(false);
    }
  }, []);

  const create = useCallback(async (request: CreateProductNameRequest) => {
    try {
      const created = await productNameService.create(request);
      setProductNames(prev => [...prev, created]);
    } catch (err) {
      throw err instanceof Error ? err : new Error('Failed to create product name');
    }
  }, []);

  const refresh = useCallback(() => {
    fetchProductNames();
  }, [fetchProductNames]);

  return {
    productNames,
    loading,
    error,
    create,
    refresh
  };
};

export default useProductName;
```

### 4. Create Component

```typescript
// src/components/ProductNameList.tsx
import React from 'react';
import { Link } from 'react-router-dom';
import { ProductName } from '@src/types/ProductName';

interface ProductNameListProps {
  productNames: ProductName[];
  loading: boolean;
  error: Error | null;
}

const ProductNameList: React.FC<ProductNameListProps> = ({ productNames, loading, error }) => {
  if (error) {
    return (
      <div className="text-center p-10">
        <div className="text-red-500">
          <h3 className="text-lg font-semibold">Error loading product names</h3>
          <p>{error.message}</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="text-center p-10">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto" />
      </div>
    );
  }

  if (!productNames || productNames.length === 0) {
    return (
      <div className="text-center p-10">
        <p className="text-gray-500">No product names found. Create one to get started.</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <h2 className="text-2xl font-bold mb-6">Product Names</h2>
      <div className="space-y-4">
        {productNames.map((item) => (
          <div
            key={item.id}
            className="p-4 bg-white rounded-lg border border-gray-200 shadow-sm"
          >
            <div className="flex justify-between items-center">
              <div>
                <Link
                  to={`/product-names/${item.id}`}
                  className="text-lg font-medium text-blue-600 hover:underline"
                >
                  {item.name}
                </Link>
                <div className="text-sm text-gray-500 mt-1">
                  Created: {item.createdAt}
                </div>
              </div>
            </div>
            <div className="mt-3 p-3 bg-gray-50 rounded">
              <div className="font-medium mb-2 text-sm">Description:</div>
              <div className="text-sm whitespace-pre-wrap">{item.description}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ProductNameList;
```

### 5. Create Page

```typescript
// src/pages/ProductNamePage.tsx
import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '@src/store/hooks';
import { productNameSelectors, productNameActions } from '@src/store/slices/productNameSlice';
import { CreateProductNameDto } from '@src/types/ProductName';

const ProductNamePage: React.FC = () => {
  const dispatch = useAppDispatch();
  const productNames = useAppSelector(productNameSelectors.selectAll);
  const loading = useAppSelector((state) => state.productName.loading);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState<CreateProductNameDto>({ name: '', description: '' });

  const handleCreate = async () => {
    try {
      await dispatch(productNameActions.create(formData)).unwrap();
      setIsModalOpen(false);
      setFormData({ name: '', description: '' });
    } catch (err) {
      console.error('Failed to create:', err);
    }
  };

  const handleRefresh = () => {
    dispatch(productNameActions.fetchAll());
  };

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold">Product Names</h2>
          <div className="text-sm text-gray-500 mt-1">
            {loading ? 'Loading...' : `${productNames.length} item(s) found`}
          </div>
        </div>
        <div className="space-x-2">
          <button
            type="button"
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
            onClick={() => setIsModalOpen(true)}
          >
            New Product Name
          </button>
          <button
            type="button"
            className="px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
            onClick={handleRefresh}
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </div>

      <ProductNameList productNames={productNames} loading={loading} error={null} />

      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Create Product Name</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <input
                  type="text"
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                <textarea
                  className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
                  rows={4}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                />
              </div>
              <div className="flex space-x-2">
                <button
                  type="button"
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
                  onClick={handleCreate}
                >
                  Create
                </button>
                <button
                  type="button"
                  className="flex-1 px-4 py-2 bg-gray-200 text-gray-700 rounded hover:bg-gray-300"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductNamePage;
```

### 6. Add Route to App.tsx

```typescript
// src/App.tsx
import React from 'react';
import { Route, Routes } from 'react-router-dom';
import AppLayout from '@src/components/AppLayout';
import ProductNamePage from '@src/pages/ProductNamePage';

const App: React.FC = () => {
  return (
    <Routes>
      <Route path="/" element={<AppLayout />}>
        <Route path="product-names" element={<ProductNamePage />} />
        <Route path="product-names/:id" element={<div>Product Name Detail</div>} />
        <Route path="*" element={<div>404 - Page Not Found</div>} />
      </Route>
    </Routes>
  );
};

export default App;
```

### 7. Create Test

```typescript
// src/tests/productName.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MockedRequest, rest, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { ProductNameList } from '@src/components/ProductNameList';
import { ProductName } from '@src/types/ProductName';

const server = setupServer();

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

test('shows empty state when no products', () => {
  render(<ProductNameList productNames={[]} loading={false} error={null} />);
  expect(screen.getByText(/No product names found/i)).toBeInTheDocument();
});

test('shows error message when error occurs', () => {
  render(<ProductNameList productNames={[]} loading={false} error={new Error('Test error')} />);
  expect(screen.getByText(/Error loading product names/i)).toBeInTheDocument();
});

test('renders product items', () => {
  const products: ProductName[] = [
    {
      id: '1',
      name: 'Product A',
      description: 'Description A',
      createdAt: '2024-01-01T00:00:00Z',
    },
  ];
  render(<ProductNameList productNames={products} loading={false} error={null} />);
  expect(screen.getByText('Product A')).toBeInTheDocument();
});
```

## Verification Steps

1. **Install dependencies**: `cd frontend && npm install`
2. **Type check**: `cd frontend && npx tsc --noEmit`
3. **Run linter**: `cd frontend && npm run lint`
4. **Build**: `cd frontend && npm run build`
5. **Start dev server**: `cd frontend && npm run dev`
6. **Verify page**: Open `http://localhost:5173/product-names` in browser

## Notes

- No `any` types - use explicit interfaces
- Use Tailwind CSS classes for styling consistency
- Use Redux Toolkit with `createSlice` for state management
- Use `useAppSelector` and `useAppDispatch` hooks from store
- Hooks should follow `useCamelCase` naming
- Component props should be typed with interfaces
