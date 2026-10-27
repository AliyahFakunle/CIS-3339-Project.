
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

<script setup>
import { computed, onMounted, ref } from 'vue'
import { getServices, searchServices } from '../api/api'
import { useToast } from 'vue-toastification'
import DataTable from '../components/DataTable.vue'

const toast = useToast()
const serviceColumns = [
  { key: 'name', label: 'Service Name' },
  { key: 'description', label: 'Service Description' }
]
const services = ref(null)
const searchBy = ref('')
const name = ref('')
const description = ref('')

const serviceRows = computed(() =>
  (services.value || []).map((service) => ({
    _id: service._id,
    name: service.name || '',
    description: service.description || ''
  }))
)

async function loadData() {
  searchBy.value = ''
  name.value = ''
  description.value = ''
  try {
    services.value = await getServices()
  } catch (error) {
    toast.error('Error loading services')
    console.error(error)
  }
}

async function handleSubmitForm() {
  if (searchBy.value === 'Service Name') {
    if (name.value) {
      try {
        services.value = await searchServices({ searchBy: 'name', name: name.value })
      } catch (error) {
        toast.error('Error searching services')
        console.error(error)
      }
    }
  } else if (searchBy.value === 'Service Description') {
    if (description.value) {
      try {
        services.value = await searchServices({ searchBy: 'description', description: description.value })
      } catch (error) {
        toast.error('Error searching services')
        console.error(error)
      }
    }
  }
}

onMounted(loadData)
</script>
