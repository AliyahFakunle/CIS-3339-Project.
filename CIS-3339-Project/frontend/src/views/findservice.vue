
<!-- F3: Services page using the reusable DataTable component -->

<template>
  <main>
    <!-- Header -->
    <div>
      <h1 class="font-bold text-4xl text-red-700 tracking-widest text-center mt-10">
        Find Services
      </h1>
    </div>

    <!-- Search Section -->
    <div class="px-10 pt-20">
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
        <h2 class="text-2xl font-bold">Search Service By</h2>

        <!-- Search selection -->
        <div class="flex flex-col">
          <select
            v-model="searchBy" aria-label="Search service by"
            class="rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
          >
            <option disabled value="">Choose a search field</option>
            <option value="Service Name">Service Name</option>
            <option value="Service Description">Service Description</option>
          </select>
        </div>

        <!-- Search by service name -->
        <div class="flex flex-col" v-if="searchBy === 'Service Name'">
          <label class="block">
            <input
              type="text"
              aria-label="Service name" v-model="name"
              @keyup.enter="handleSubmitForm"
              placeholder="Enter service name"
              class="w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
            />
          </label>
        </div>

        <!-- Search by service description -->
        <div class="flex flex-col" v-if="searchBy === 'Service Description'">
          <label class="block">
            <input
              type="text"
              aria-label="Service description" v-model="description"
              @keyup.enter="handleSubmitForm"
              placeholder="Enter service description"
              class="w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
            />
          </label>
        </div>
      </div>

      <!-- Search buttons -->
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
        <div></div>
        <div></div>

        <div class="mt-5 grid-cols-2">
          <button
            class="mr-10 border border-red-700 bg-white text-red-700 rounded"
            @click="loadData"
            type="button"
          >
            Clear Search
          </button>

          <button
            class="bg-red-700 text-white rounded"
            @click="handleSubmitForm"
            type="button"
          >
            Search Service
          </button>
        </div>
      </div>
    </div>

    <hr class="mt-10 mb-10" />

    <!-- Services Table Section -->
    <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
      <div class="ml-10">
        <h2 class="text-2xl font-bold">List of Services</h2>
        <h3 class="italic">Click table row to view service details</h3>
      </div>

      <!-- F3: Reusable DataTable -->
      <div class="flex flex-col col-span-2" :aria-busy="loading">
        <p v-if="loading" role="status" class="p-4 bg-gray-50 rounded">Loading services…</p>
        <div v-else-if="error" role="alert" class="p-4 border border-red-700 rounded">
          <p class="text-red-700">{{ error }}</p>
          <button type="button" class="mt-3 bg-red-700 text-white rounded" @click="execute()">Retry</button>
        </div>
        <template v-else>
          <p v-if="!serviceRows.length" role="status" class="p-4 bg-gray-50 rounded">No services found.</p>
          <DataTable
            :columns="serviceColumns"
            :rows="serviceRows"
            :page-size="10"
            @row-click="$router.push({
              name: 'servicedetails',
              params: { id: $event._id }
            })"
          />
        </template>
      </div>
    </div>
  </main>
</template>

<script setup>
// F1: Converted from Options API (export default with data, computed, mounted, methods) to <script setup>.
import { computed, onMounted, ref } from 'vue'
import { getServices, searchServices } from '../api/api'
import { useApi } from '../composables/useApi'
import DataTable from '../components/DataTable.vue'
// F1: components option removed. Imported components are available in the template automatically.

const serviceColumns = [
  { key: 'name', label: 'Service Name' },
  { key: 'description', label: 'Service Description' }
]
// F1: data() fields -> ref()
const searchBy = ref('')
const name = ref('')
const description = ref('')

// Retry repeats the submitted query even if the search inputs have changed.
let submittedQuery = null
const { data: services, loading, error, execute } = useApi(() =>
  submittedQuery ? searchServices(submittedQuery) : getServices()
)
// F1: computed option -> computed()
const serviceRows = computed(() =>
  (Array.isArray(services.value) ? services.value : []).map((service) => ({
    _id: service._id,
    name: service.name || '',
    description: service.description || ''
  }))
)

// F1: methods -> plain functions
function loadData() {
  searchBy.value = ''
  name.value = ''
  description.value = ''
  submittedQuery = null
  return execute()
}

function handleSubmitForm() {
  if (searchBy.value === 'Service Name' && name.value.trim()) {
    submittedQuery = { searchBy: 'name', name: name.value.trim() }
  } else if (searchBy.value === 'Service Description' && description.value.trim()) {
    submittedQuery = { searchBy: 'description', description: description.value.trim() }
  } else {
    return
  }
  return execute()
}

// F1: mounted() -> onMounted()
onMounted(loadData)
</script>
