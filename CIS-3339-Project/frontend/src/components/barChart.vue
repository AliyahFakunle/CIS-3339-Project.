<template>
  <div>
    <canvas class="p-10" ref="attendanceChart"></canvas>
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

// Replaces this.$refs.attendanceChart with a template ref.
const attendanceChart = ref(null)
let chartInstance = null

function renderChart() {
  if (!attendanceChart.value) return
  // Destroy previous Chart.js instance before recreating it.
  if (chartInstance) chartInstance.destroy()
  chartInstance = new Chart(attendanceChart.value, {
    type: 'bar',
    data: {
      labels: props.label,
      datasets: [{ borderWidth: 1, data: props.chartData }]
    },
    options: {
      scales: { y: { ticks: { stepSize: 1 } }, x: { gridLines: { display: false } } },
      plugins: {
        legend: { display: false },
        title: { display: true, text: 'Attendance Chart' }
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
