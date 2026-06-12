import { ref } from 'vue'
import { defineStore } from 'pinia'
import axios from 'axios'
import type {
  Emergency,
  EmergencyPersonnel,
  EmergencyEvent,
  DeclareEmergencyRequest,
  EscalateEmergencyRequest,
  DispatchPersonnelRequest,
  ResolveEmergencyRequest
} from '@pipeline/shared'

export const useEmergencyStore = defineStore('emergency', () => {
  const emergencies = ref<Emergency[]>([])
  const activeEmergencies = ref<Emergency[]>([])
  const currentEmergency = ref<(Emergency & { personnel: EmergencyPersonnel[]; events: EmergencyEvent[]; alerts: unknown[] }) | null>(null)
  const loading = ref(false)

  async function fetchAll(params?: { status?: string; severity?: string; page?: number }) {
    loading.value = true
    try {
      const { data } = await axios.get('/api/emergencies', { params })
      emergencies.value = data.data
      return data
    } finally {
      loading.value = false
    }
  }

  async function fetchActive() {
    try {
      const { data } = await axios.get('/api/emergencies/active')
      activeEmergencies.value = data.data
      return data.data
    } catch {
      return []
    }
  }

  async function fetchById(id: string) {
    loading.value = true
    try {
      const { data } = await axios.get(`/api/emergencies/${id}`)
      currentEmergency.value = data
      return data
    } finally {
      loading.value = false
    }
  }

  async function declare(req: DeclareEmergencyRequest) {
    const { data } = await axios.post('/api/emergencies', req)
    emergencies.value.unshift(data)
    return data
  }

  async function escalate(id: string, req: EscalateEmergencyRequest) {
    const { data } = await axios.patch(`/api/emergencies/${id}/escalate`, req)
    if (currentEmergency.value?.id === id) {
      currentEmergency.value.severity = data.severity
      currentEmergency.value.status = data.status
    }
    return data
  }

  async function resolve(id: string, req: ResolveEmergencyRequest) {
    const { data } = await axios.patch(`/api/emergencies/${id}/resolve`, req)
    if (currentEmergency.value?.id === id) {
      currentEmergency.value.status = 'resolved'
    }
    activeEmergencies.value = activeEmergencies.value.filter(e => e.id !== id)
    return data
  }

  async function close(id: string) {
    const { data } = await axios.patch(`/api/emergencies/${id}/close`)
    if (currentEmergency.value?.id === id) {
      currentEmergency.value.status = 'closed'
    }
    return data
  }

  async function dispatchPersonnel(emergencyId: string, req: DispatchPersonnelRequest) {
    const { data } = await axios.post(`/api/emergencies/${emergencyId}/personnel`, req)
    if (currentEmergency.value?.id === emergencyId) {
      currentEmergency.value.personnel.push(data)
    }
    return data
  }

  async function updatePersonnel(emergencyId: string, personnelId: string, update: { status?: string; position?: unknown }) {
    const { data } = await axios.patch(`/api/emergencies/${emergencyId}/personnel/${personnelId}`, update)
    if (currentEmergency.value?.id === emergencyId) {
      const idx = currentEmergency.value.personnel.findIndex(p => p.id === personnelId)
      if (idx >= 0) currentEmergency.value.personnel[idx] = data
    }
    return data
  }

  async function linkAlert(emergencyId: string, alertId: string) {
    await axios.post(`/api/emergencies/${emergencyId}/alerts`, { alertId })
  }

  async function fetchEvents(emergencyId: string) {
    const { data } = await axios.get(`/api/emergencies/${emergencyId}/events`)
    if (currentEmergency.value?.id === emergencyId) {
      currentEmergency.value.events = data.data
    }
    return data.data
  }

  async function fetchSensors(emergencyId: string) {
    const { data } = await axios.get(`/api/emergencies/${emergencyId}/sensors`)
    return data
  }

  function handleRealtimeEvent(event: string, payload: Record<string, unknown>) {
    if (event === 'emergency:declared') {
      activeEmergencies.value.unshift(payload as unknown as Emergency)
    } else if (event === 'emergency:resolved') {
      activeEmergencies.value = activeEmergencies.value.filter(e => e.id !== payload.id)
    } else if (event === 'emergency:escalated') {
      const e = activeEmergencies.value.find(e => e.id === payload.id)
      if (e) {
        e.severity = payload.severity as Emergency['severity']
        e.status = 'escalated'
      }
    } else if (event === 'emergency:personnel_moved' && currentEmergency.value) {
      const p = currentEmergency.value.personnel.find(p => p.id === payload.personnelId)
      if (p) {
        p.position = payload.position as EmergencyPersonnel['position']
        p.status = (payload.status as EmergencyPersonnel['status']) || p.status
      }
    }
  }

  return {
    emergencies, activeEmergencies, currentEmergency, loading,
    fetchAll, fetchActive, fetchById, declare, escalate, resolve, close,
    dispatchPersonnel, updatePersonnel, linkAlert, fetchEvents, fetchSensors,
    handleRealtimeEvent
  }
})
