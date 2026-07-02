<template>
  <main class="q-pa-md">
    <header class="row justify-between items-center q-mb-lg">
      <h1 class="text-h5" data-testid="orders-page-heading">Orders</h1>
      <q-input
        v-model="filter"
        label="Search orders..."
        outlined
        dense
        class="q-ml-auto"
        style="width: 300px"
        debounce="300"
      >
        <template v-slot:append>
          <q-icon name="search" />
        </template>
      </q-input>
    </header>

    <section>
      <q-table
        title="Order History"
        :rows="orders"
        :columns="columns"
        row-key="id"
        v-model:pagination="pagination"
        :filter="filter"
        @request="onRequest"
      >
        <template v-slot:body-cell-items="props">
          <q-td :props="props">
            {{ props.value.join(', ') }}
          </q-td>
        </template>
        
        <template v-slot:body-cell-total="props">
          <q-td :props="props">
            ${{ props.value.toFixed(2) }}
          </q-td>
        </template>
      </q-table>
    </section>
  </main>
</template>

<script setup lang="ts">
import { useOrders } from '../features/orders/useOrders'

const columns = [
  { 
    name: 'id', 
    label: 'Order ID', 
    field: 'id', 
    sortable: true, 
    align: 'left' as const 
  },
  { 
    name: 'status', 
    label: 'Status', 
    field: 'status', 
    sortable: true, 
    align: 'center' as const 
  },
  { 
    name: 'items', 
    label: 'Items', 
    field: 'items', 
    sortable: false, 
    align: 'left' as const 
  },
  { 
    name: 'total', 
    label: 'Total', 
    field: 'total', 
    sortable: true, 
    align: 'center' as const 
  },
  { 
    name: 'createdAt', 
    label: 'Created', 
    field: 'createdAt', 
    sortable: true, 
    align: 'center' as const 
  },
]

const {
  orders,
  filter,
  pagination,
  onRequest,
} = useOrders()
</script>
