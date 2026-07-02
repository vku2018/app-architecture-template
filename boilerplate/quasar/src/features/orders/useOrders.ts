/**
 * QUASAR-COMPOSABLE-PATTERN: Orders table composable (ViewModel).
 * 
 * Extracts business logic from OrdersPage.vue:
 * - Table data fetching via orders port
 * - Pagination state management
 * - Sorting state management
 * - Search/filter state
 * 
 * Page (View) only composes this composable + template.
 */

import { ref, onMounted } from 'vue'
import { ordersPortInstance } from '../../services/orders'
import type { Order } from './types'

interface PaginationState {
  page: number
  rowsPerPage: number
  sortBy?: string
  descending?: boolean
  rowsNumber?: number
}

interface TableRequestProps {
  pagination: {
    page: number
    rowsPerPage: number
    sortBy?: string
    descending?: boolean
  }
}

export function useOrders() {
  // Table data
  const orders = ref<Order[]>([])
  
  // Filter state
  const filter = ref('')
  
  // Pagination state
  const pagination = ref<PaginationState>({
    page: 1,
    rowsPerPage: 10,
    sortBy: 'createdAt',
    descending: false,
    rowsNumber: 0,
  })

  async function fetchOrders(props: TableRequestProps): Promise<void> {
    const { page, rowsPerPage, sortBy, descending } = props.pagination
    
    const sortField = sortBy ?? 'createdAt'
    const sortOrder = descending ? 'desc' : 'asc' as const

    const response = await ordersPortInstance.getOrders({
      page: page,
      pageSize: rowsPerPage,
      sortField: sortField,
      sortOrder: sortOrder
    })

    orders.value = response.data
    pagination.value.rowsNumber = response.totalCount
  }

  function onRequest(props: TableRequestProps): void {
    fetchOrders(props)
  }

  function refresh(): void {
    fetchOrders({ pagination: pagination.value })
  }

  onMounted(() => {
    refresh()
  })

  return {
    // Table data
    orders,
    
    // Filter state
    filter,
    
    // Pagination state
    pagination,
    
    // Actions
    onRequest,
    refresh,
  }
}
