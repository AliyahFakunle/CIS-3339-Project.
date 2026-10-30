
<!-- F3: Events page using the reusable DataTable component -->

<template>
  <main>
    <!-- Header -->
    <div>
      <h1 class="font-bold text-4xl text-red-700 tracking-widest text-center mt-10">
        List of Events
      </h1>
    </div>

    <!-- Search Section -->
    <div class="px-10 pt-20">
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
        <h2 class="text-2xl font-bold">Search Event By</h2>

        <!-- Search selection -->
        <div class="flex flex-col">
          <select
            v-model="searchBy" aria-label="Search event by"
            class="rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
          >
            <option disabled value="">Choose a search field</option>
            <option value="Event Name">Event Name</option>
            <option value="Event Date">Event Date</option>
          </select>
        </div>

        <!-- Search by event name -->
        <div class="flex flex-col" v-if="searchBy === 'Event Name'">
          <label class="block">
            <input
              type="text"
              aria-label="Event name" v-model="name"
              @keyup.enter="handleSubmitForm"
              placeholder="Enter event name"
              class="w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
            />
          </label>
        </div>

        <!-- Search by event date -->
        <div class="flex flex-col" v-if="searchBy === 'Event Date'">
          <input
            type="date"
            aria-label="Event date" v-model="eventDate"
            @keyup.enter="handleSubmitForm"
            class="w-full rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
          />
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
            Search Event
          </button>
        </div>
      </div>
    </div>

    <hr class="mt-10 mb-10" />

    <!-- Events Table Section -->
    <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
      <div class="ml-10">
        <h2 class="text-2xl font-bold">List of Events</h2>
        <h3 class="italic">Click table row to view event details</h3>
      </div>

      <!-- F3: Reusable DataTable -->
      <div class="flex flex-col col-span-2" :aria-busy="loading">
        <p v-if="loading" role="status" class="p-4 bg-gray-50 rounded">Loading events…</p>
        <div v-else-if="error" role="alert" class="p-4 border border-red-700 rounded">
          <p class="text-red-700">{{ error }}</p>
          <button type="button" class="mt-3 bg-red-700 text-white rounded" @click="execute()">Retry</button>
        </div>
        <template v-else>
          <p v-if="!eventRows.length" role="status" class="p-4 bg-gray-50 rounded">No events found.</p>
          <DataTable
            :columns="eventColumns"
            :rows="eventRows"
            :page-size="10"
            @row-click="$router.push({
              name: 'eventdetails',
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
import { getEvents, searchEvents } from '../api/api'
import { useApi } from '../composables/useApi'
import DataTable from '../components/DataTable.vue'
// F1: components option removed. Imported components are available in the template automatically.

const eventColumns = [
  { key: 'name', label: 'Event Name' },
  { key: 'date', label: 'Event Date' },
  { key: 'address', label: 'Event Address' }
]
// F1: data() fields -> ref()
const searchBy = ref('')
const name = ref('')
const eventDate = ref('')

// Retry repeats the submitted query even if the search inputs have changed.
let submittedQuery = null
const { data: events, loading, error, execute } = useApi(() =>
  submittedQuery ? searchEvents(submittedQuery) : getEvents()
)
// F1: computed option -> computed()
const eventRows = computed(() =>
  (Array.isArray(events.value) ? events.value : []).map((event) => ({
    _id: event._id,
    name: event.name || '',
    date: event.date ? formatDate(event.date) : '',
    address: event.address?.line1 || ''
  }))
)

// F1: methods -> plain functions
function loadData() {
  searchBy.value = ''
  name.value = ''
  eventDate.value = ''
  submittedQuery = null
  return execute()
}

function handleSubmitForm() {
  if (searchBy.value === 'Event Name' && name.value.trim()) {
    submittedQuery = { searchBy: 'name', name: name.value.trim() }
  } else if (searchBy.value === 'Event Date' && eventDate.value) {
    // Date inputs already supply YYYY-MM-DD without timezone conversion.
    submittedQuery = { searchBy: 'date', eventDate: eventDate.value }
  } else {
    return
  }
  return execute()
}

function formatDate(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${month}/${day}/${year}`
}

// F1: mounted() -> onMounted()
onMounted(loadData)
</script>
