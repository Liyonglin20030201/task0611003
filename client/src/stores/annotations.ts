import { defineStore } from 'pinia'
import { ref } from 'vue'
import axios from 'axios'
import type { Annotation } from '@pipeline/shared'

export const useAnnotationStore = defineStore('annotations', () => {
  const annotations = ref<Annotation[]>([])
  const loading = ref(false)

  async function fetchAnnotations(params?: Record<string, unknown>) {
    loading.value = true
    try {
      const res = await axios.get('/api/annotations', { params })
      annotations.value = res.data
    } finally {
      loading.value = false
    }
  }

  async function createAnnotation(data: Partial<Annotation>) {
    const res = await axios.post('/api/annotations', data)
    annotations.value.unshift(res.data)
    return res.data
  }

  async function lockAnnotation(id: string) {
    const res = await axios.post(`/api/annotations/${id}/lock`)
    return res.data
  }

  async function unlockAnnotation(id: string) {
    await axios.delete(`/api/annotations/${id}/lock`)
  }

  async function updateAnnotation(id: string, data: Partial<Annotation>) {
    const res = await axios.put(`/api/annotations/${id}`, data)
    const idx = annotations.value.findIndex(a => a.id === id)
    if (idx >= 0) annotations.value[idx] = res.data
    return res.data
  }

  function handleRemoteUpdate(action: string, annotation: Annotation) {
    if (action === 'create') {
      if (!annotations.value.find(a => a.id === annotation.id)) {
        annotations.value.unshift(annotation)
      }
    } else if (action === 'update') {
      const idx = annotations.value.findIndex(a => a.id === annotation.id)
      if (idx >= 0) annotations.value[idx] = annotation
    }
  }

  return { annotations, loading, fetchAnnotations, createAnnotation, lockAnnotation, unlockAnnotation, updateAnnotation, handleRemoteUpdate }
})
