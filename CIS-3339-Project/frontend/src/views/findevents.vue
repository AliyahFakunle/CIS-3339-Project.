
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
            v-model="searchBy"
            class="rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
          >
            <option value="Event Name">Event Name</option>
            <option value="Event Date">Event Date</option>
          </select>
        </div>

        <!-- Search by event name -->
        <div class="flex flex-col" v-if="searchBy === 'Event Name'">
          <label class="block">
            <input
              type="text"
              v-model="name"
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
            v-model="eventDate"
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
      <div class="flex flex-col col-span-2">
        <DataTable
          :columns="eventColumns"
          :rows="eventRows"
          :page-size="10"
          @row-click="$router.push({
            name: 'eventdetails',
            params: { id: $event._id }
          })"
        />
      </div>
    </div>
  </main>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { getEvents, searchEvents } from '../api/api'
import { useToast } from 'vue-toastification'
import DataTable from '../components/DataTable.vue'

const toast = useToast()
const eventColumns = [
  { key: 'name', label: 'Event Name' },
  { key: 'date', label: 'Event Date' },
  { key: 'address', label: 'Event Address' }
]
const events = ref(null)
const searchBy = ref(null)
const name = ref(null)
const eventDate = ref(null)
const isLoading = ref(false)

const eventRows = computed(() =>
  (events.value || []).map((event) => ({
    _id: event._id,
    name: event.name || '',
    date: event.date ? formatDate(event.date) : '',
    address: event.address?.line1 || ''
  }))
)

async function loadData() {
  searchBy.value = null
  name.value = null
  eventDate.value = null
  isLoading.value = true
  try {
    events.value = await getEvents()
  } catch (error) {
    toast.error('Error loading events')
    console.error(error)
  } finally {
    isLoading.value = false
  }
}

async function handleSubmitForm() {
  if (searchBy.value === 'Event Name') {
    if (name.value) {
      try {
        events.value = await searchEvents({ searchBy: 'name', name: name.value })
      } catch (error) {
        toast.error('Error searching events')
        console.error(error)
      }
    }
  } else if (searchBy.value === 'Event Date') {
    if (eventDate.value) {
      try {
        const date = new Date(eventDate.value)
        const formattedDate = date.toISOString().substring(0, 10)
        events.value = await searchEvents({ searchBy: 'date', eventDate: formattedDate })
      } catch (error) {
        toast.error('Error searching events')
        console.error(error)
      }
    }
  }
}

function formatDate(date) {
  const isoDate = new Date(date)
  const year = isoDate.getUTCFullYear()
  const month = String(isoDate.getUTCMonth() + 1).padStart(2, '0')
  const day = String(isoDate.getUTCDate()).padStart(2, '0')
  return `${month}/${day}/${year}`
}

onMounted(loadData)
</script>
