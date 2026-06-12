import { defineStore } from 'pinia'
import { ref } from 'vue'
import axios from 'axios'
import type { Inspection, InspectionRoute, InspectionTrack } from '@pipeline/shared'

export const useInspectionStore = defineStore('inspection', () => {
  const inspections = ref<Inspection[]>([])
  const currentRoute = ref<InspectionRoute | null>(null)
  const currentTrack = ref<InspectionTrack[]>([])
  const loading = ref(false)

  async function fetchInspections(params?: Record<string, unknown>) {
    loading.value = true
    try {
      const res = await axios.get('/api/inspections', { params })
      inspections.value = res.data.data
    } finally {
      loading.value = false
    }
  }

  async function createInspection(data: Partial<Inspection>) {
    const res = await axios.post('/api/inspections', data)
    inspections.value.unshift(res.data)
    return res.data
  }

  async function planRoute(inspectionId: string, route: Partial<InspectionRoute>) {
    const res = await axios.put(`/api/inspections/${inspectionId}/route`, route)
    currentRoute.value = res.data
    return res.data
  }

  async function fetchTrack(inspectionId: string) {
    const res = await axios.get(`/api/inspections/${inspectionId}/track`)
    currentTrack.value = res.data
    return res.data
  }

  async function updateStatus(inspectionId: string, status: string) {
    await axios.put(`/api/inspections/${inspectionId}/status`, { status })
    const inspection = inspections.value.find(i => i.id === inspectionId)
    if (inspection) inspection.status = status as Inspection['status']
  }

  return { inspections, currentRoute, currentTrack, loading, fetchInspections, createInspection, planRoute, fetchTrack, updateStatus }
})
