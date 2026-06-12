<template>
  <div v-if="active" class="cross-section-tool">
    <div class="cs-controls">
      <div class="cs-header">
        <h4>剖面测量</h4>
        <button class="cs-close" @click="$emit('close')">×</button>
      </div>
      <label class="cs-label">切面位置</label>
      <input type="range" class="cs-slider" v-model.number="clipPosition" :min="-50" :max="50" @input="updateMeasure" />
      <div class="cs-axis-row">
        <label class="cs-label">切面方向</label>
        <div class="cs-radios">
          <label><input type="radio" v-model="axis" value="x" @change="updateMeasure" /> X轴</label>
          <label><input type="radio" v-model="axis" value="y" @change="updateMeasure" /> Y轴</label>
          <label><input type="radio" v-model="axis" value="z" @change="updateMeasure" /> Z轴</label>
        </div>
      </div>
      <div class="cs-results">
        <p>切面位置: <strong>{{ clipPosition.toFixed(1) }} m</strong></p>
        <p>测量跨度: <strong>{{ measureSpan.toFixed(2) }} m</strong></p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

defineProps<{ active: boolean; scene?: unknown; renderer?: unknown }>()
defineEmits(['close'])

const clipPosition = ref(0)
const axis = ref('x')
const measureSpan = ref(0)

function updateMeasure() {
  measureSpan.value = Math.abs(clipPosition.value * 2)
}
</script>

<style scoped>
.cross-section-tool {
  position: absolute;
  bottom: 20px;
  left: 20px;
  z-index: 16;
}
.cs-controls {
  background: rgba(0, 0, 0, 0.88);
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 8px;
  padding: 14px 16px;
  color: white;
  min-width: 220px;
}
.cs-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.cs-header h4 { margin: 0; font-size: 14px; }
.cs-close { background: none; border: none; color: #888; font-size: 18px; cursor: pointer; }
.cs-close:hover { color: white; }
.cs-label { display: block; color: #aaa; font-size: 12px; margin: 8px 0 4px; }
.cs-slider { width: 100%; cursor: pointer; }
.cs-axis-row { margin-top: 10px; }
.cs-radios { display: flex; gap: 12px; margin-top: 4px; }
.cs-radios label { font-size: 13px; cursor: pointer; display: flex; align-items: center; gap: 3px; }
.cs-radios input { cursor: pointer; }
.cs-results { margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(255,255,255,0.1); }
.cs-results p { margin: 4px 0; font-size: 13px; color: #ccc; }
.cs-results strong { color: #4fc3f7; }
</style>
