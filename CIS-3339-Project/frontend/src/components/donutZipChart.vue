<template>
  <div class="w-1/2">
    <canvas class="p-10" ref="zipChart"></canvas>
  </div>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { Chart, registerables } from 'chart.js'

Chart.register(...registerables)

// Options API props migrated to defineProps() in Composition API.
const props = defineProps({
  label: { type: Array, default: () => [] },
  chartData: { type: Array, default: () => [] }
})

// Replaces this.$refs.zipChart with a template ref.
const zipChart = ref(null)
let chartInstance = null

function renderChart() {
  if (!zipChart.value) return
  // Destroy previous Chart.js instance before recreating it.
  if (chartInstance) chartInstance.destroy()
  chartInstance = new Chart(zipChart.value, {
    type: 'doughnut',
    data: {
      labels: props.label,
      datasets: [{ borderWidth: 1, data: props.chartData }]
    },
    options: {
      
      plugins: {
        legend: { display: false },
        title: { display: true, text: 'Clients by Zip Code' }
      },
      responsive: true,
      maintainAspectRatio: true
    }
  })
}

// Options API mounted() migrated to onMounted() lifecycle hook.
onMounted(renderChart)

// Keep charts updated when parent data changes after API requests.
watch(() => [props.label, props.chartData], renderChart, { deep: true })

// Clean up the Chart.js instance when the component is removed.
onBeforeUnmount(() => {
  if (chartInstance) chartInstance.destroy()
})
</script>
