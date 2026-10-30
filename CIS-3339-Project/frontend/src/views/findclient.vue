
<!-- F3: Client search page using the reusable DataTable component -->
<template>
  <main>
    <div>
      <h1 class="font-bold text-4xl text-red-700 tracking-widest text-center mt-10">
        Find Client
      </h1>
    </div>

    <div class="px-10 pt-20">
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
        <h2 class="text-2xl font-bold">Search Client By</h2>

        <div class="flex flex-col">
          <select
            v-model="searchBy" aria-label="Search client by"
            class="rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
          >
            <option disabled value="">Choose a search field</option>
            <option value="Client Name">Client Name</option>
            <option value="Client Number">Client Number</option>
          </select>
        </div>

        <div class="flex flex-col" v-if="searchBy === 'Client Name'">
          <label class="block">
            <input
              type="text"
              aria-label="Client first name" v-model="firstName"
              @keyup.enter="handleSubmitForm"
              placeholder="Enter first name"
              class="w-full rounded-md border-gray-300 shadow-sm"
            />
          </label>
        </div>

        <div class="flex flex-col" v-if="searchBy === 'Client Name'">
          <label class="block">
            <input
              type="text"
              aria-label="Client last name" v-model="lastName"
              @keyup.enter="handleSubmitForm"
              placeholder="Enter last name"
              class="w-full rounded-md border-gray-300 shadow-sm"
            />
          </label>
        </div>

        <div class="flex flex-col" v-if="searchBy === 'Client Number'">
          <input
            type="text"
            aria-label="Client phone number" v-model="phoneNumber"
            @keyup.enter="handleSubmitForm"
            placeholder="Enter Client Phone Number"
            class="w-full rounded-md border-gray-300 shadow-sm"
          />
        </div>
      </div>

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
            Search Client
          </button>
        </div>
      </div>
    </div>

    <hr class="mt-10 mb-10" />

    <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
      <div class="ml-10">
        <h2 class="text-2xl font-bold">List of Clients</h2>
        <h3 class="italic">Click table row to view client details</h3>
      </div>

      <!-- F3: Reusable table with sorting, pagination, and clickable rows -->
      <div class="flex flex-col col-span-2" :aria-busy="loading">
        <p v-if="loading" role="status" class="p-4 bg-gray-50 rounded">Loading clients…</p>
        <div v-else-if="error" role="alert" class="p-4 border border-red-700 rounded">
          <p class="text-red-700">{{ error }}</p>
          <button type="button" class="mt-3 bg-red-700 text-white rounded" @click="execute()">Retry</button>
        </div>
        <template v-else>
          <p v-if="!clientRows.length" role="status" class="p-4 bg-gray-50 rounded">No clients found.</p>
          <DataTable
            :columns="clientColumns"
            :rows="clientRows"
            :page-size="10"
            @row-click="$router.push({
              name: 'clientdetails',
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
import { getClients, searchClients } from '../api/api'
import { useApi } from '../composables/useApi'
import DataTable from '../components/DataTable.vue'
// F1: components option removed. Imported components are available in the template automatically.

const clientColumns = [
  { key: 'name', label: 'Name' },
  { key: 'phone', label: 'Phone number' },
  { key: 'city', label: 'City' }
]
// F1: data() fields -> ref()
const searchBy = ref('')
const firstName = ref('')
const lastName = ref('')
const phoneNumber = ref('')

// Retry repeats the submitted query even if the search inputs have changed.
let submittedQuery = null
const { data: clients, loading, error, execute } = useApi(() =>
  submittedQuery ? searchClients(submittedQuery) : getClients()
)
// F1: computed option -> computed()
const clientRows = computed(() =>
  (Array.isArray(clients.value) ? clients.value : []).map((client) => ({
    _id: client._id,
    name: `${client.firstName || ''} ${client.lastName || ''}`.trim(),
    phone: client.phoneNumber?.primary || '',
    city: client.address?.city || ''
  }))
)

// F1: methods -> plain functions
function loadData() {
  searchBy.value = ''
  firstName.value = ''
  lastName.value = ''
  phoneNumber.value = ''
  submittedQuery = null
  return execute()
}

function handleSubmitForm() {
  if (searchBy.value === 'Client Name' && (firstName.value.trim() || lastName.value.trim())) {
    submittedQuery = {
      searchBy: 'name',
      firstName: firstName.value.trim(),
      lastName: lastName.value.trim()
    }
  } else if (searchBy.value === 'Client Number' && phoneNumber.value.trim()) {
    submittedQuery = { searchBy: 'number', phoneNumber: phoneNumber.value.trim() }
  } else {
    return
  }
  return execute()
}

// F1: mounted() -> onMounted()
onMounted(loadData)
</script>
