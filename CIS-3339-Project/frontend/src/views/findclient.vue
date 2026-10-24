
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
            v-model="searchBy"
            class="rounded-md border-gray-300 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
          >
            <option value="Client Name">Client Name</option>
            <option value="Client Number">Client Number</option>
          </select>
        </div>

        <div class="flex flex-col" v-if="searchBy === 'Client Name'">
          <label class="block">
            <input
              type="text"
              v-model="firstName"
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
              v-model="lastName"
              @keyup.enter="handleSubmitForm"
              placeholder="Enter last name"
              class="w-full rounded-md border-gray-300 shadow-sm"
            />
          </label>
        </div>

        <div class="flex flex-col" v-if="searchBy === 'Client Number'">
          <input
            type="text"
            v-model="phoneNumber"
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
      <div class="flex flex-col col-span-2">
        <DataTable
          :columns="clientColumns"
          :rows="clientRows"
          :page-size="10"
          @row-click="$router.push({
            name: 'clientdetails',
            params: { id: $event._id }
          })"
        />
      </div>
    </div>
  </main>
</template>

<script>
import { getClients, searchClients } from '../api/api'
import { useToast } from 'vue-toastification'
import DataTable from '../components/DataTable.vue'

const toast = useToast()

export default {
  components: {
    DataTable
  },

  data() {
    return {
      clientColumns: [
        { key: 'name', label: 'Name' },
        { key: 'phone', label: 'Phone number' },
        { key: 'city', label: 'City' }
      ],
      clients: null,
      searchBy: '',
      firstName: '',
      lastName: '',
      phoneNumber: ''
    }
  },

  computed: {
    clientRows() {
      return (this.clients || []).map(client => ({
        _id: client._id,
        name: `${client.firstName || ''} ${client.lastName || ''}`.trim(),
        phone: client.phoneNumber?.primary || '',
        city: client.address?.city || ''
      }))
    }
  },

  mounted() {
    this.loadData()
  },

  methods: {
    async loadData() {
      this.searchBy = ''
      this.firstName = ''
      this.lastName = ''
      this.phoneNumber = ''

      try {
        const response = await getClients()
        this.clients = response
      } catch (error) {
        toast.error(error)
      }
    },

    async handleSubmitForm() {
      if (this.searchBy === 'Client Name') {
        if (this.firstName || this.lastName) {
          try {
            const query = {
              searchBy: 'name',
              firstName: this.firstName,
              lastName: this.lastName
            }

            const response = await searchClients(query)
            this.clients = response
          } catch (error) {
            toast.error(error)
          }
        }
      } else if (this.searchBy === 'Client Number') {
        if (this.phoneNumber) {
          try {
            const query = {
              searchBy: 'number',
              phoneNumber: this.phoneNumber
            }

            const response = await searchClients(query)
            this.clients = response
          } catch (error) {
            toast.error(error)
          }
        }
      }
    }
  }
}
</script>
