<template>
  <div class="timeline-control">
    <div class="timeline-header">
      <span class="timeline-label">时间轴回放</span>
      <span class="timeline-time" v-if="currentSnapshot">{{ formatTime(currentSnapshot.timestamp) }}</span>
    </div>
    <div class="timeline-bar">
      <input
        type="range"
        class="timeline-slider"
        :min="0"
        :max="maxIndex"
        :value="currentIndex"
        @input="onSeek(($event.target as HTMLInputElement).valueAsNumber)"
      />
    </div>
    <div class="timeline-actions">
      <button class="tl-btn" @click="togglePlay">{{ playing ? '⏸ 暂停' : '▶ 播放' }}</button>
      <select class="tl-speed" v-model.number="speed" @change="onSpeedChange">
        <option :value="0.5">0.5x</option>
        <option :value="1">1x</option>
        <option :value="2">2x</option>
        <option :value="4">4x</option>
      </select>
      <span class="timeline-progress">{{ currentIndex + 1 }} / {{ total }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useTimeline } from '@/composables/useTimeline'

const emit = defineEmits<{ (e: 'snapshot', data: unknown): void }>()

const { snapshots, currentIndex, playing, loadSnapshots, play, stop, seekTo, setSpeed, getCurrentSnapshot } = useTimeline()

const speed = ref(1)
const maxIndex = computed(() => Math.max(0, snapshots.value.length - 1))
const total = computed(() => snapshots.value.length || 0)
const currentSnapshot = computed(() => getCurrentSnapshot())

function togglePlay() {
  if (playing.value) { stop() } else { play() }
}

function onSeek(val: number) {
  seekTo(val)
  const snapshot = getCurrentSnapshot()
  if (snapshot) emit('snapshot', snapshot.stateData)
}

function onSpeedChange() {
  setSpeed(speed.value)
}

function formatTime(ts: string) {
  return new Date(ts).toLocaleString('zh-CN')
}

onMounted(() => { loadSnapshots() })
</script>

<style scoped>
.timeline-control {
  position: absolute;
  bottom: 0; left: 0; right: 0;
  background: rgba(0, 0, 0, 0.88);
  padding: 10px 20px 14px;
  z-index: 15;
}
.timeline-header {
  display: flex;
  justify-content: space-between;
  color: #fff;
  font-size: 13px;
  margin-bottom: 6px;
}
.timeline-label { font-weight: bold; }
.timeline-time { color: #4fc3f7; }
.timeline-bar { padding: 4px 0; }
.timeline-slider {
  width: 100%;
  height: 4px;
  -webkit-appearance: none;
  appearance: none;
  background: #444;
  border-radius: 2px;
  outline: none;
  cursor: pointer;
}
.timeline-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 14px; height: 14px;
  background: #4fc3f7;
  border-radius: 50%;
  cursor: grab;
}
.timeline-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 8px;
}
.tl-btn {
  background: #4fc3f7;
  border: none;
  color: #111;
  padding: 4px 12px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  font-weight: bold;
}
.tl-btn:hover { background: #80d8ff; }
.tl-speed {
  background: #333;
  color: white;
  border: 1px solid #555;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 12px;
}
.timeline-progress { color: #888; font-size: 12px; }
</style>
