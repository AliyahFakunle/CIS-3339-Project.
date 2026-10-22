<template>
  <div>
    <canvas class="p-10" ref="attendanceChart"></canvas>
  </div>
</template>

<script setup>
// F1: Converted from Options API (props + mounted) to <script setup>.
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { Chart, registerables, Colors } from 'chart.js'

Chart.register(...registerables)
Chart.register(Colors)

// F1: props option -> defineProps()
const props = defineProps({
  label: {
    type: Array,
    default: () => []
  },
  chartData: {
    type: Array,
    default: () => []
  }
})

// F1: this.$refs.attendanceChart -> template ref
const attendanceChart = ref(null)
let chartInstance = null

// F1: mounted() -> onMounted()
onMounted(() => {
  chartInstance = new Chart(attendanceChart.value, {
    type: 'bar',
    data: {
      labels: props.label,
      datasets: [
        {
          borderWidth: 1,
          data: props.chartData
        }
      ]
    },
    options: {
      scales: {
        y: {
          ticks: {
            stepSize: 1
          }
        },
        x: {
          grid: {
            display: false
          }
        }
      },
      plugins: {
        legend: {
          display: false
        },
        title: {
          display: true,
          text: 'Attendance Chart'
        }
      },
      responsive: true,
      maintainAspectRatio: true
    }
  })
})

// F1: destroy the chart when leaving the page so Chart.js does not warn about
// reusing a canvas when the user navigates back to the dashboard
onBeforeUnmount(() => {
  if (chartInstance) chartInstance.destroy()
})
</script>
