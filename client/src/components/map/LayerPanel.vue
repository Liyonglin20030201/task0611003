<template>
  <div class="layer-panel">
    <h4>图层控制</h4>
    <div v-for="layer in layerStore.layers" :key="layer.id" class="layer-item" @click="toggle(layer)">
      <span class="layer-checkbox" :class="{ checked: layer.visible }"></span>
      <span class="layer-color" :style="{ backgroundColor: layer.color }"></span>
      <span class="layer-name">{{ layer.name }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useLayerStore } from '@/stores/layers'

const layerStore = useLayerStore()

function toggle(layer: { id: string; visible: boolean }) {
  layerStore.toggleLayer(layer.id)
}
</script>

<style scoped>
.layer-panel {
  background: rgba(0, 0, 0, 0.82);
  border-radius: 8px;
  padding: 12px 14px;
  color: white;
  min-width: 150px;
  user-select: none;
}
.layer-panel h4 {
  margin-bottom: 10px;
  font-size: 13px;
  color: #aaa;
  font-weight: normal;
}
.layer-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 4px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 13px;
  transition: background 0.15s;
}
.layer-item:hover { background: rgba(255,255,255,0.08); }
.layer-checkbox {
  width: 14px; height: 14px;
  border: 2px solid #666;
  border-radius: 3px;
  position: relative;
  flex-shrink: 0;
}
.layer-checkbox.checked {
  background: #4fc3f7;
  border-color: #4fc3f7;
}
.layer-checkbox.checked::after {
  content: '';
  position: absolute;
  top: 1px; left: 3px;
  width: 4px; height: 7px;
  border: solid white;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg);
}
.layer-color {
  width: 12px; height: 12px;
  border-radius: 3px;
  flex-shrink: 0;
}
.layer-name { flex: 1; }
</style>
