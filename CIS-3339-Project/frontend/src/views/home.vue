<!-- This is the home view - which shows a dashboard -->
<template>
  <main>
    <div>
      <h1 class="font-bold text-4xl text-red-700 tracking-widest text-center mt-10">
        Dashboard
      </h1>
      <br />
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
        <div class="ml-10"></div>
        <section class="flex flex-col col-span-2" :aria-busy="loading" aria-labelledby="attendance-heading">
          <h2 id="attendance-heading" class="font-bold text-4xl text-red-700 tracking-widest text-center mt-10">
              Events Attendance
          </h2>
      
          <p v-if="loading" role="status" class="mt-10 text-center text-gray-500 animate-pulse">
            Loading event attendance...
          </p>
          <div v-else-if="error" role="alert" class="mt-10 p-4 bg-red-50 text-red-900">
            <p>{{ error }}</p>
            <button type="button" class="mt-3 rounded bg-red-800 px-4 py-2 text-white" @click="getAttendanceData()">
              Retry attendance
            </button>
          </div>
          <p v-else-if="!recentEvents.length" class="flex justify-center mt-10">No events found.</p>
          <table v-else class="min-w-full shadow-md rounded">
            <thead class="bg-gray-50 text-xl">
              <tr class="p-4 text-left">
                <th class="p-4 text-left">Event Name</th>
                <th class="p-4 text-left">Event Date</th>
                <th class="p-4 text-left">Number of Attendees</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-300"> 
              <tr
                @click="editEvent(event._id)"
                v-for="event in recentEvents"
                :key="event._id"
              >
                <td class="p-2 text-left">{{ event.name }}</td>
                <td class="p-2 text-left">{{ formatDate(event.date) }}</td>
                <td class="p-2 text-left">{{ attendeeCount(event) }}</td>
              </tr>
            </tbody>
          </table>
          
          <div v-if="!loading && !error && recentEvents.length">
            <AttendanceChart
              :label="labels"
              :chart-data="chartData"
            ></AttendanceChart>
          </div>
        </section>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-10">
        <div class="ml-10"></div>
        <section class="flex flex-col col-span-2" :aria-busy="zipLoading" aria-labelledby="zip-heading">
          <h2 id="zip-heading" class="font-bold text-4xl text-red-700 tracking-widest text-center mt-10">
              Clients by Zip Code
          </h2>
          
          <p v-if="zipLoading" role="status" class="mt-10 text-center text-gray-500 animate-pulse">
            Loading clients by ZIP code...
          </p>
          <div v-else-if="zipError" role="alert" class="mt-10 p-4 bg-red-50 text-red-900">
            <p>{{ zipError }}</p>
            <button type="button" class="mt-3 rounded bg-red-800 px-4 py-2 text-white" @click="getZipData()">
              Retry ZIP codes
            </button>
          </div>
          <p v-else-if="!zips.length" class="flex justify-center mt-10">No clients found.</p>
          <table v-else class="min-w-full shadow-md rounded">
            <thead class="bg-gray-50 text-xl">
              <tr class="p-4 text-left">
                <th class="p-4 text-left">Zip Number</th>
                <th class="p-4 text-left">Client Count</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-300">
              <tr
                v-for="zip in zips"
                :key="zip._id"
              >
                <td class="p-2 text-left">{{ zip._id }}</td>
                <td class="p-2 text-left">{{ zip.count }}</td>
              </tr>
            </tbody>
          </table>
          <div v-if="!zipLoading && !zipError && zips.length" class="flex justify-center mt-10">
            <ZipChart
              :label="zipLabels"
              :chart-data="zipChartData"
            ></ZipChart>
          </div>
        </section>
      </div>
    </div>
  </main>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import AttendanceChart from '../components/barChart.vue'
import ZipChart from '../components/donutZipChart.vue'
import { getAttendance, getClientsByZipCode } from '../api/api'
import { useApi } from '../composables/useApi'

const router = useRouter()

// Each dashboard endpoint can fail and retry without affecting the other.
const { data: attendance, loading, error, execute: getAttendanceData } = useApi(getAttendance)
const { data: zipData, loading: zipLoading, error: zipError, execute: getZipData } = useApi(getClientsByZipCode)
const recentEvents = computed(() => Array.isArray(attendance.value) ? attendance.value : [])
const zips = computed(() => Array.isArray(zipData.value) ? zipData.value : [])
const labels = computed(() => recentEvents.value.map((event) => `${event.name} (${formatDate(event.date)})`))
const chartData = computed(() => recentEvents.value.map(attendeeCount))
const zipLabels = computed(() => zips.value.map((zip) => zip._id))
const zipChartData = computed(() => zips.value.map((zip) => zip.count))

function attendeeCount(event) {
  return Array.isArray(event.attendees) ? event.attendees.length : 0
}

// method called to format the event date
function formatDate(date) {
  const isoDate = new Date(date)
  const year = isoDate.getUTCFullYear()
  const month = String(isoDate.getUTCMonth() + 1).padStart(2, '0')
  const day = String(isoDate.getUTCDate()).padStart(2, '0')
  return `${month}/${day}/${year}`
}

// F1: the template called editEvent() but the method never existed, which caused a
// console error when a row was clicked. It now opens the event details page.
function editEvent(id) {
  router.push({ name: 'eventdetails', params: { id } })
}

// F1: mounted() -> onMounted()
onMounted(() => {
  getAttendanceData()
  getZipData()
})
</script>
