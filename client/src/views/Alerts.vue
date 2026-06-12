<template>
  <div class="alerts-page">
    <div class="page-header">
      <h2>告警中心</h2>
      <div class="filters">
        <select v-model="filters.status" @change="loadAlerts" class="filter-select">
          <option value="">全部状态</option>
          <option value="active">活跃</option>
          <option value="acknowledged">已确认</option>
          <option value="resolved">已解决</option>
        </select>
        <select v-model="filters.level" @change="loadAlerts" class="filter-select">
          <option value="">全部级别</option>
          <option value="info">信息</option>
          <option value="warning">警告</option>
          <option value="critical">严重</option>
          <option value="emergency">紧急</option>
        </select>
      </div>
    </div>

    <table class="data-table">
      <thead>
        <tr>
          <th>级别</th>
          <th>告警标题</th>
          <th>状态</th>
          <th>时间</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="alert in alertStore.alerts" :key="alert.id">
          <td><span class="level-tag" :class="`level-${alert.level}`">{{ levelLabel(alert.level) }}</span></td>
          <td>{{ alert.title }}</td>
          <td><span class="status-sm" :class="`st-${alert.status}`">{{ alert.status }}</span></td>
          <td>{{ formatTime(alert.createdAt) }}</td>
          <td>
            <button v-if="alert.status === 'active'" class="ack-btn" @click="acknowledge(alert.id)">确认告警</button>
            <span v-else class="done-text">已处理</span>
          </td>
        </tr>
        <tr v-if="!alertStore.alerts.length">
          <td colspan="5" class="empty-row">{{ alertStore.loading ? '加载中...' : '暂无告警' }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useAlertStore } from '@/stores/alerts'

const alertStore = useAlertStore()
const filters = ref({ status: '', level: '' })

const levelLabels: Record<string, string> = { info: '信息', warning: '警告', critical: '严重', emergency: '紧急' }
function levelLabel(l: string) { return levelLabels[l] || l }
function formatTime(t: string) { return t ? new Date(t).toLocaleString('zh-CN') : '-' }

function loadAlerts() {
  const params: Record<string, string> = {}
  if (filters.value.status) params.status = filters.value.status
  if (filters.value.level) params.level = filters.value.level
  alertStore.fetchAlerts(params)
}

async function acknowledge(id: string) {
  await alertStore.acknowledgeAlert(id)
  loadAlerts()
}

onMounted(loadAlerts)
</script>

<style scoped>
.alerts-page { padding: 24px; color: white; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.page-header h2 { font-size: 20px; }
.filters { display: flex; gap: 10px; }
.filter-select { background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.15); color: white; padding: 6px 10px; border-radius: 6px; font-size: 13px; outline: none; }
.filter-select option { background: #1e1e2e; }
.data-table { width: 100%; border-collapse: collapse; }
.data-table th, .data-table td { padding: 12px 14px; text-align: left; border-bottom: 1px solid rgba(255,255,255,0.06); font-size: 13px; }
.data-table th { color: #888; font-weight: normal; }
.data-table td { color: #ddd; }
.level-tag { padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: bold; }
.level-info { background: rgba(33,150,243,0.2); color: #4fc3f7; }
.level-warning { background: rgba(255,152,0,0.2); color: #ffb74d; }
.level-critical { background: rgba(244,67,54,0.2); color: #ef5350; }
.level-emergency { background: rgba(156,39,176,0.2); color: #ce93d8; }
.status-sm { font-size: 12px; }
.st-active { color: #ef5350; }
.st-acknowledged { color: #ffb74d; }
.st-resolved { color: #81c784; }
.ack-btn { background: rgba(255,152,0,0.2); border: 1px solid #ff9800; color: #ffb74d; padding: 4px 12px; border-radius: 4px; cursor: pointer; font-size: 12px; }
.ack-btn:hover { background: rgba(255,152,0,0.35); }
.done-text { color: #666; font-size: 12px; }
.empty-row { text-align: center; color: #666; padding: 40px !important; }
</style>
