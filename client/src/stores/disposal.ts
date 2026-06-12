import { ref, computed } from 'vue'
import { defineStore } from 'pinia'
import axios from 'axios'
import type { DisposalSuggestion, DisposalRule, SuggestionStatus, SuggestionPriority } from '@pipeline/shared'

export const useDisposalStore = defineStore('disposal', () => {
  const suggestions = ref<DisposalSuggestion[]>([])
  const rules = ref<DisposalRule[]>([])
  const selectedSuggestion = ref<DisposalSuggestion | null>(null)
  const loading = ref(false)

  const pendingSuggestions = computed(() => suggestions.value.filter(s => s.status === 'pending'))
  const criticalSuggestions = computed(() => suggestions.value.filter(s => s.priority === 'critical' && s.status === 'pending'))

  async function fetchSuggestions(params?: { alertId?: string; status?: SuggestionStatus; priority?: SuggestionPriority }) {
    loading.value = true
    try {
      const { data } = await axios.get('/api/disposal/suggestions', { params })
      suggestions.value = data.data
      return data
    } finally {
      loading.value = false
    }
  }

  async function fetchSuggestionById(id: string) {
    const { data } = await axios.get(`/api/disposal/suggestions/${id}`)
    selectedSuggestion.value = data
    return data
  }

  async function acceptSuggestion(id: string) {
    const { data } = await axios.post(`/api/disposal/suggestions/${id}/accept`)
    const idx = suggestions.value.findIndex(s => s.id === id)
    if (idx >= 0) suggestions.value[idx].status = 'accepted'
    return data
  }

  async function rejectSuggestion(id: string) {
    const { data } = await axios.post(`/api/disposal/suggestions/${id}/reject`)
    const idx = suggestions.value.findIndex(s => s.id === id)
    if (idx >= 0) suggestions.value[idx].status = 'rejected'
    return data
  }

  async function executeAction(suggestionId: string, actionIndex: number) {
    const { data } = await axios.post(`/api/disposal/suggestions/${suggestionId}/execute`, { actionIndex })
    const idx = suggestions.value.findIndex(s => s.id === suggestionId)
    if (idx >= 0) suggestions.value[idx].status = 'executed'
    return data
  }

  async function generateForAlert(alertId: string) {
    const { data } = await axios.post('/api/disposal/generate', { alertId })
    if (data.data?.length) {
      suggestions.value.unshift(...data.data)
    }
    return data
  }

  async function fetchRules() {
    const { data } = await axios.get('/api/disposal/rules')
    rules.value = data.data
    return data.data
  }

  async function createRule(rule: Partial<DisposalRule>) {
    const { data } = await axios.post('/api/disposal/rules', rule)
    rules.value.unshift(data)
    return data
  }

  async function updateRule(id: string, updates: Partial<DisposalRule>) {
    const { data } = await axios.patch(`/api/disposal/rules/${id}`, updates)
    const idx = rules.value.findIndex(r => r.id === id)
    if (idx >= 0) rules.value[idx] = data
    return data
  }

  async function deleteRule(id: string) {
    await axios.delete(`/api/disposal/rules/${id}`)
    rules.value = rules.value.filter(r => r.id !== id)
  }

  function addRealtimeSuggestion(suggestion: DisposalSuggestion) {
    suggestions.value.unshift(suggestion)
  }

  return {
    suggestions, rules, selectedSuggestion, loading,
    pendingSuggestions, criticalSuggestions,
    fetchSuggestions, fetchSuggestionById, acceptSuggestion, rejectSuggestion,
    executeAction, generateForAlert, fetchRules, createRule, updateRule, deleteRule,
    addRealtimeSuggestion
  }
})
