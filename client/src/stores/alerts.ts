import { defineStore } from 'pinia'
import { ref } from 'vue'
import axios from 'axios'
import type { Alert } from '@pipeline/shared'

export const useAlertStore = defineStore('alerts', () => {
  const alerts = ref<Alert[]>([])
  const activeAlerts = ref<Alert[]>([])
  const loading = ref(false)

  async function fetchAlerts(params?: Record<string, unknown>) {
    loading.value = true
    try {
      const res = await axios.get('/api/alerts', { params })
      alerts.value = res.data.data
    } finally {
      loading.value = false
    }
  }

  async function fetchActiveAlerts() {
    const res = await axios.get('/api/alerts', { params: { status: 'active' } })
    activeAlerts.value = res.data.data
  }

  async function acknowledgeAlert(alertId: string) {
    await axios.post(`/api/alerts/${alertId}/acknowledge`)
    const idx = activeAlerts.value.findIndex(a => a.id === alertId)
    if (idx >= 0) activeAlerts.value.splice(idx, 1)
  }

  function addRealtimeAlert(alert: Alert) {
    activeAlerts.value.unshift(alert)
  }

  function updateAlertStatus(alertId: string, status: string) {
    const alert = activeAlerts.value.find(a => a.id === alertId)
    if (alert && status !== 'active') {
      activeAlerts.value = activeAlerts.value.filter(a => a.id !== alertId)
    }
  }

  return { alerts, activeAlerts, loading, fetchAlerts, fetchActiveAlerts, acknowledgeAlert, addRealtimeAlert, updateAlertStatus }
})
