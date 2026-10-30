
<template>
  <div class="overflow-x-auto">
    <table class="min-w-full border-collapse border">
      <thead>
        <tr class="bg-gray-100">
          <th
            v-for="column in columns"
            :key="column.key"
            class="border p-3 text-left cursor-pointer"
            @click="sortBy(column.key)"
          >
            {{ column.label }}
            <span v-if="sortKey === column.key">
              {{ sortOrder === 1 ? '▲' : '▼' }}
            </span>
          </th>
        </tr>
      </thead>

      <tbody>
      <tr
     v-for="(row, index) in paginatedRows"
     :key="row._id ?? index"
     class="cursor-pointer hover:bg-red-100"
     @click="emit('row-click', row)"     >
          <td
            v-for="column in columns"
            :key="column.key"
            class="border p-3"
          >
            {{ row[column.key] }}
          </td>
        </tr>

        <tr v-if="paginatedRows.length === 0">
          <td
            :colspan="columns.length"
            class="border p-3 text-center"
          >
            No records found.
          </td>
        </tr>
      </tbody>
    </table>

    <div class="flex items-center justify-between mt-4">
      <button
        class="border px-4 py-2 rounded disabled:opacity-50"
        :disabled="currentPage === 1"
        @click="currentPage--"
      >
        Previous
      </button>

      <span>
        Page {{ currentPage }} of {{ totalPages }}
        <span class="block text-sm">
          Showing {{ rows.length ? (currentPage - 1) * Math.max(1, pageSize) + 1 : 0 }}-{{ Math.min(currentPage * Math.max(1, pageSize), rows.length) }} of {{ rows.length }}
        </span>
      </span>

      <button
        class="border px-4 py-2 rounded disabled:opacity-50"
        :disabled="currentPage === totalPages"
        @click="currentPage++"
      >
        Next
      </button>
    </div>
  </div>
</template>

<script setup>
// F3: Reusable DataTable using Vue 3 Composition API.
// Supports dynamic columns, sorting, and pagination.
import { ref, computed, watch } from 'vue'

const props = defineProps({
  columns: {
    type: Array,
    required: true
  },
  rows: {
    type: Array,
    required: true
  },
  pageSize: {
    type: Number,
    default: 10
  }
})
const emit = defineEmits(['row-click'])
const currentPage = ref(1)
const sortKey = ref('')
const sortOrder = ref(1)

function sortBy(key) {
  if (sortKey.value === key && sortOrder.value === -1) {
    // F3: the third click restores the original input order.
    sortKey.value = ''
    sortOrder.value = 1
  } else if (sortKey.value === key) {
    sortOrder.value = -1
  } else {
    sortKey.value = key
    sortOrder.value = 1
  }
  currentPage.value = 1
}

const sortedRows = computed(() => {
  if (!sortKey.value) return [...props.rows]

  return [...props.rows].sort((a, b) => {
    const first = a[sortKey.value]
    const second = b[sortKey.value]

    return String(first ?? '').localeCompare(
      String(second ?? ''),
      undefined,
      { numeric: true, sensitivity: 'base' }
    ) * sortOrder.value
  })
})

const totalPages = computed(() =>
  Math.max(1, Math.ceil(sortedRows.value.length / Math.max(1, props.pageSize)))
)

const paginatedRows = computed(() => {
  const start = (currentPage.value - 1) * Math.max(1, props.pageSize)
  return sortedRows.value.slice(start, start + Math.max(1, props.pageSize))
})

watch(
  () => props.rows,
  () => {
    currentPage.value = 1
  }
)

watch(totalPages, (pages) => {
  if (currentPage.value > pages) currentPage.value = pages
})
</script>