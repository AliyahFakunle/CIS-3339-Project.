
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
            v-model="searchBy"
            class="rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
          >
            <option value="Service Name">Service Name</option>
            <option value="Service Description">Service Description</option>
          </select>
        </div>

        <!-- Search by service name -->
        <div class="flex flex-col" v-if="searchBy === 'Service Name'">
          <label class="block">
            <input
              type="text"
              v-model="name"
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
              v-model="description"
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
      <div class="flex flex-col col-span-2">
        <DataTable
          :columns="serviceColumns"
          :rows="serviceRows"
          :page-size="10"
          @row-click="$router.push({
            name: 'servicedetails',
            params: { id: $event._id }
          })"
        />
      </div>
    </div>
  </main>
</template>

<script>
import { getServices, searchServices } from '../api/api'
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
      // F3: Dynamic columns for services
      serviceColumns: [
        { key: 'name', label: 'Service Name' },
        { key: 'description', label: 'Service Description' }
      ],

      // Service records
      services: null,

      // Search parameters
      searchBy: '',
      name: '',
      description: ''
    }
  },

  // F3: Convert API services into table rows
  computed: {
    serviceRows() {
      return (this.services || []).map(service => ({
        _id: service._id,
        name: service.name || '',
        description: service.description || ''
      }))
    }
  },

  mounted() {
    this.loadData()
  },

  methods: {
    // Load all services and clear search fields
    async loadData() {
      this.searchBy = ''
      this.name = ''
      this.description = ''

      try {
        const response = await getServices()
        this.services = response
      } catch (error) {
        toast.error('Error loading services')
        console.error(error)
      }
    },

    // Search services by name or description
    async handleSubmitForm() {
      if (this.searchBy === 'Service Name') {
        if (this.name) {
          try {
            const query = {
              searchBy: 'name',
              name: this.name
            }

            const response = await searchServices(query)
            this.services = response
          } catch (error) {
            toast.error('Error searching services')
            console.error(error)
          }
        }
      } else if (this.searchBy === 'Service Description') {
        if (this.description) {
          try {
            const query = {
              searchBy: 'description',
              description: this.description
            }

            const response = await searchServices(query)
            this.services = response
          } catch (error) {
            toast.error('Error searching services')
            console.error(error)
          }
        }
      }
    }
  }
}
</script>
