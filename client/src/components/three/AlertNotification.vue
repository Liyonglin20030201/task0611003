<template>
  <div v-if="alertStore.activeAlerts.length > 0" class="alert-notification">
    <transition-group name="alert-slide">
      <div v-for="alert in latestAlerts" :key="alert.id" class="alert-item" :class="`alert-${alert.level}`">
        <span class="alert-icon">⚠</span>
        <span class="alert-title">{{ alert.title }}</span>
        <button class="alert-btn" @click.stop="acknowledge(alert.id)">确认</button>
      </div>
    </transition-group>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useAlertStore } from '@/stores/alerts'

const alertStore = useAlertStore()
const latestAlerts = computed(() => alertStore.activeAlerts.slice(0, 5))

function acknowledge(alertId: string) {
  alertStore.acknowledgeAlert(alertId)
}
</script>

<style scoped>
.alert-notification {
  position: absolute;
  top: 50px;
  right: 12px;
  z-index: 20;
  max-width: 320px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.alert-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  color: white;
  font-size: 13px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.3);
}
.alert-warning { background: rgba(255, 152, 0, 0.92); }
.alert-critical { background: rgba(244, 67, 54, 0.92); }
.alert-emergency { background: rgba(156, 39, 176, 0.92); }
.alert-info { background: rgba(33, 150, 243, 0.92); }
.alert-icon { font-size: 15px; flex-shrink: 0; }
.alert-title { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.alert-btn {
  background: rgba(255,255,255,0.25);
  border: none;
  color: white;
  padding: 3px 8px;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
  flex-shrink: 0;
}
.alert-btn:hover { background: rgba(255,255,255,0.4); }
.alert-slide-enter-active, .alert-slide-leave-active { transition: all 0.3s ease; }
.alert-slide-enter-from { transform: translateX(100%); opacity: 0; }
.alert-slide-leave-to { transform: translateX(100%); opacity: 0; }
</style>
