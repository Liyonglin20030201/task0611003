<template>
  <div class="scene-page">
    <SceneContainer ref="sceneRef" />
    <div class="scene-right-tools">
      <AnnotationPanel />
      <button class="tool-btn" :class="{ active: showCrossSection }" @click="showCrossSection = !showCrossSection">
        剖面测量
      </button>
      <button class="tool-btn" :class="{ active: showTimeline }" @click="showTimeline = !showTimeline">
        时间轴
      </button>
    </div>
    <CrossSection v-if="showCrossSection" :active="showCrossSection" :scene="sceneRef?.scene" :renderer="sceneRef?.renderer" @close="showCrossSection = false" />
    <Timeline v-if="showTimeline" @snapshot="handleSnapshot" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import SceneContainer from '@/components/three/SceneContainer.vue'
import AnnotationPanel from '@/components/annotation/AnnotationPanel.vue'
import CrossSection from '@/components/three/CrossSection.vue'
import Timeline from '@/components/three/Timeline.vue'

const sceneRef = ref<InstanceType<typeof SceneContainer> | null>(null)
const showCrossSection = ref(false)
const showTimeline = ref(false)

function handleSnapshot(data: unknown) {
  console.log('Timeline snapshot:', data)
}
</script>

<style scoped>
.scene-page { width: 100%; height: 100%; position: relative; }
.scene-right-tools {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 11;
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: flex-end;
}
.tool-btn {
  background: rgba(0,0,0,0.75);
  color: #ccc;
  border: 1px solid rgba(255,255,255,0.2);
  padding: 6px 14px;
  border-radius: 6px;
  cursor: pointer;
  font-size: 13px;
  transition: all 0.2s;
}
.tool-btn:hover { color: white; border-color: #4fc3f7; }
.tool-btn.active { color: #4fc3f7; border-color: #4fc3f7; background: rgba(79,195,247,0.12); }
</style>
