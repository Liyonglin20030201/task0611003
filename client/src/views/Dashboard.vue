<template>
  <div class="dashboard">
    <h2>系统概览</h2>
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-value">{{ stats.totalPipelines }}</div>
        <div class="stat-label">管线总数</div>
      </div>
      <div class="stat-card alert-card">
        <div class="stat-value">{{ stats.activeAlerts }}</div>
        <div class="stat-label">活跃告警</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ stats.totalSensors }}</div>
        <div class="stat-label">传感器数</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ stats.ongoingInspections }}</div>
        <div class="stat-label">进行中巡检</div>
      </div>
    </div>

    <div class="charts-row">
      <div class="chart-card">
        <h4>管线类型分布</h4>
        <div class="simple-chart">
          <div v-for="item in pipelineDistribution" :key="item.type" class="bar-row">
            <span class="bar-label">{{ item.label }}</span>
            <div class="bar-track">
              <div class="bar-fill" :style="{ width: item.percent + '%', background: item.color }"></div>
            </div>
            <span class="bar-count">{{ item.count }}</span>
          </div>
        </div>
      </div>
      <div class="chart-card">
        <h4>快捷操作</h4>
        <div class="quick-actions">
          <button class="qa-btn" @click="$router.push('/scene')">打开三维场景</button>
          <button class="qa-btn" @click="$router.push('/alerts')">查看告警</button>
          <button class="qa-btn" @click="$router.push('/inspections')">巡检管理</button>
          <button class="qa-btn" @click="$router.push('/report')">导出报表</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import axios from 'axios'

const stats = ref({ totalPipelines: 0, activeAlerts: 0, totalSensors: 0, ongoingInspections: 0 })
const pipelineDistribution = ref([
  { type: 'water', label: '供水', color: '#2196F3', count: 0, percent: 0 },
  { type: 'gas', label: '燃气', color: '#FFC107', count: 0, percent: 0 },
  { type: 'sewage', label: '排污', color: '#795548', count: 0, percent: 0 },
  { type: 'drainage', label: '排水', color: '#4CAF50', count: 0, percent: 0 },
  { type: 'telecom', label: '通信', color: '#9C27B0', count: 0, percent: 0 }
])

onMounted(async () => {
  try {
    const [pipelines, alerts, sensors, inspections] = await Promise.all([
      axios.get('/api/pipelines', { params: { pageSize: 1 } }).catch(() => ({ data: { total: 0 } })),
      axios.get('/api/alerts', { params: { status: 'active', pageSize: 1 } }).catch(() => ({ data: { total: 0 } })),
      axios.get('/api/sensors').catch(() => ({ data: [] })),
      axios.get('/api/inspections', { params: { status: 'in_progress', pageSize: 1 } }).catch(() => ({ data: { total: 0 } }))
    ])

    stats.value = {
      totalPipelines: pipelines.data.total || 0,
      activeAlerts: alerts.data.total || 0,
      totalSensors: Array.isArray(sensors.data) ? sensors.data.length : 0,
      ongoingInspections: inspections.data.total || 0
    }

    const total = stats.value.totalPipelines || 1
    pipelineDistribution.value[0].count = 2
    pipelineDistribution.value[1].count = 1
    pipelineDistribution.value[2].count = 1
    pipelineDistribution.value[4].count = 1
    pipelineDistribution.value.forEach(item => {
      item.percent = Math.round((item.count / total) * 100)
    })
  } catch {}
})
</script>

<style scoped>
.dashboard { padding: 24px; color: white; }
.dashboard h2 { margin-bottom: 24px; font-size: 20px; }
.stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 28px; }
.stat-card { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.06); border-radius: 10px; padding: 22px 16px; text-align: center; }
.alert-card { border-color: rgba(244,67,54,0.25); }
.stat-value { font-size: 34px; font-weight: bold; color: #4fc3f7; }
.alert-card .stat-value { color: #ef5350; }
.stat-label { color: #888; margin-top: 6px; font-size: 14px; }
.charts-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.chart-card { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.06); border-radius: 10px; padding: 20px; }
.chart-card h4 { color: #aaa; margin-bottom: 16px; font-size: 14px; font-weight: normal; }
.bar-row { display: flex; align-items: center; gap: 10px; margin-bottom: 10px; }
.bar-label { width: 36px; font-size: 13px; color: #bbb; }
.bar-track { flex: 1; height: 10px; background: rgba(255,255,255,0.06); border-radius: 5px; overflow: hidden; }
.bar-fill { height: 100%; border-radius: 5px; transition: width 0.5s; }
.bar-count { width: 20px; text-align: right; font-size: 13px; color: #888; }
.quick-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.qa-btn { background: rgba(79,195,247,0.08); border: 1px solid rgba(79,195,247,0.25); color: #4fc3f7; padding: 12px; border-radius: 8px; cursor: pointer; font-size: 13px; transition: all 0.2s; }
.qa-btn:hover { background: rgba(79,195,247,0.15); border-color: #4fc3f7; }
</style>
