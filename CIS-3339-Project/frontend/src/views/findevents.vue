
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

<script>
import { getEvents, searchEvents } from '../api/api'
import { useToast } from 'vue-toastification'
import DataTable from '../components/DataTable.vue'

const toast = useToast()

export default {
  // Register reusable DataTable component
  components: {
    DataTable
  },

  data() {
    return {
      // F3: Dynamic columns for the events table
      eventColumns: [
        { key: 'name', label: 'Event Name' },
        { key: 'date', label: 'Event Date' },
        { key: 'address', label: 'Event Address' }
      ],

      // Event records
      events: null,

      // Search parameters
      searchBy: null,
      name: null,
      eventDate: null,

      // Loading state
      isLoading: false
    }
  },

  // F3: Convert API event records into reusable table rows
  computed: {
    eventRows() {
      return (this.events || []).map(event => ({
        _id: event._id,
        name: event.name || '',
        date: event.date ? this.formatDate(event.date) : '',
        address: event.address?.line1 || ''
      }))
    }
  },

  mounted() {
    this.loadData()
  },

  methods: {
    // Load all events and clear search fields
    async loadData() {
      this.searchBy = null
      this.name = null
      this.eventDate = null
      this.isLoading = true

      try {
        const response = await getEvents()
        this.events = response
      } catch (error) {
        toast.error('Error loading events')
        console.error(error)
      } finally {
        this.isLoading = false
      }
    },

    // Search events by name or date
    async handleSubmitForm() {
      if (this.searchBy === 'Event Name') {
        if (this.name) {
          try {
            const query = {
              searchBy: 'name',
              name: this.name
            }

            const response = await searchEvents(query)
            this.events = response
          } catch (error) {
            toast.error('Error searching events')
            console.error(error)
          }
        }
      } else if (this.searchBy === 'Event Date') {
        if (this.eventDate) {
          try {
            const eventDate = new Date(this.eventDate)
            const formattedDate = eventDate.toISOString().substring(0, 10)

            const query = {
              searchBy: 'date',
              eventDate: formattedDate
            }

            const response = await searchEvents(query)
            this.events = response
          } catch (error) {
            toast.error('Error searching events')
            console.error(error)
          }
        }
      }
    },

    // Format dates as MM/DD/YYYY
    formatDate(date) {
      const isoDate = new Date(date)
      const year = isoDate.getUTCFullYear()
      const month = String(isoDate.getUTCMonth() + 1).padStart(2, '0')
      const day = String(isoDate.getUTCDate()).padStart(2, '0')

      return `${month}/${day}/${year}`
    }
  }
}
</script>