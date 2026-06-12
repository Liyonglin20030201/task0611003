import { ref } from 'vue'
import { defineStore } from 'pinia'
import axios from 'axios'
import type { EventReport, CreateReportRequest, UpdateReportRequest, GenerateReportRequest, ReportStatus } from '@pipeline/shared'

export const useEventReportStore = defineStore('eventReport', () => {
  const reports = ref<EventReport[]>([])
  const currentReport = ref<EventReport | null>(null)
  const loading = ref(false)
  const generating = ref(false)

  async function fetchAll(params?: { status?: ReportStatus; emergencyId?: string }) {
    loading.value = true
    try {
      const { data } = await axios.get('/api/event-reports', { params })
      reports.value = data.data
      return data
    } finally {
      loading.value = false
    }
  }

  async function fetchById(id: string) {
    loading.value = true
    try {
      const { data } = await axios.get(`/api/event-reports/${id}`)
      currentReport.value = data
      return data
    } finally {
      loading.value = false
    }
  }

  async function create(req: CreateReportRequest) {
    const { data } = await axios.post('/api/event-reports', req)
    reports.value.unshift(data)
    return data
  }

  async function generateFromEmergency(req: GenerateReportRequest) {
    generating.value = true
    try {
      const { data } = await axios.post('/api/event-reports/generate', req)
      reports.value.unshift(data)
      currentReport.value = data
      return data
    } finally {
      generating.value = false
    }
  }

  async function update(id: string, req: UpdateReportRequest) {
    const { data } = await axios.patch(`/api/event-reports/${id}`, req)
    if (currentReport.value?.id === id) {
      Object.assign(currentReport.value, req)
    }
    return data
  }

  async function updateStatus(id: string, status: ReportStatus) {
    const { data } = await axios.patch(`/api/event-reports/${id}/status`, { status })
    if (currentReport.value?.id === id) {
      currentReport.value.status = status
    }
    const idx = reports.value.findIndex(r => r.id === id)
    if (idx >= 0) reports.value[idx].status = status
    return data
  }

  async function deleteReport(id: string) {
    await axios.delete(`/api/event-reports/${id}`)
    reports.value = reports.value.filter(r => r.id !== id)
    if (currentReport.value?.id === id) currentReport.value = null
  }

  async function exportPdf(id: string) {
    const response = await axios.get(`/api/event-reports/${id}/export/pdf`, { responseType: 'blob' })
    const url = URL.createObjectURL(response.data)
    const a = document.createElement('a')
    a.href = url
    a.download = `event-report-${id}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function uploadAttachment(reportId: string, file: File, description?: string) {
    const formData = new FormData()
    formData.append('file', file)
    if (description) formData.append('description', description)
    const { data } = await axios.post(`/api/event-reports/${reportId}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
    return data
  }

  return {
    reports, currentReport, loading, generating,
    fetchAll, fetchById, create, generateFromEmergency,
    update, updateStatus, deleteReport, exportPdf, uploadAttachment
  }
})
