import { defineStore } from 'pinia'
import { ref } from 'vue'
import axios from 'axios'
import type { PipelineLayer } from '@pipeline/shared'

export const useLayerStore = defineStore('layers', () => {
  const layers = ref<(PipelineLayer & { visible: boolean })[]>([])
  const loading = ref(false)

  async function fetchLayers() {
    loading.value = true
    try {
      const res = await axios.get('/api/pipelines/layers')
      layers.value = res.data.map((l: PipelineLayer) => ({ ...l, visible: true }))
    } finally {
      loading.value = false
    }
  }

  function toggleLayer(layerId: string) {
    const layer = layers.value.find(l => l.id === layerId)
    if (layer) layer.visible = !layer.visible
  }

  function setLayerVisibility(layerId: string, visible: boolean) {
    const layer = layers.value.find(l => l.id === layerId)
    if (layer) layer.visible = visible
  }

  return { layers, loading, fetchLayers, toggleLayer, setLayerVisibility }
})
