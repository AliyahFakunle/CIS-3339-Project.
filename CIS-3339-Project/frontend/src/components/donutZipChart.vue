<template>
  <div class="w-1/2">
    <canvas class="p-10" ref="zipChart"></canvas>
  </div>
</template>

<script setup>
// F1: Converted from Options API (props + mounted) to <script setup>.
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { Chart, registerables } from 'chart.js'

Chart.register(...registerables)

// F1: props option -> defineProps() (label and chartData)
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

// F1: this.$refs.zipChart -> template ref
const zipChart = ref(null)
let chartInstance = null

// F1: mounted() -> onMounted(). Uses the props to load the chart's values.
onMounted(() => {
  chartInstance = new Chart(zipChart.value, {
    type: 'doughnut',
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
      plugins: {
        legend: {
          display: false
        },
        title: {
          display: true,
          text: 'Clients by Zip Code'
        }
      },
      responsive: true,
      maintainAspectRatio: true
    }
  })
})

// F1: clean up the chart when the component is removed
onBeforeUnmount(() => {
  if (chartInstance) chartInstance.destroy()
})
</script>
