<template>
  <div class="inspections-page">
    <div class="page-header">
      <h2>巡检管理</h2>
      <button class="primary-btn" @click="showDialog = true">+ 新建巡检任务</button>
    </div>

    <table class="data-table">
      <thead>
        <tr>
          <th>任务名称</th>
          <th>状态</th>
          <th>计划开始</th>
          <th>计划结束</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="item in inspectionStore.inspections" :key="item.id">
          <td>{{ item.title }}</td>
          <td><span class="status-tag" :class="`status-${item.status}`">{{ statusLabel(item.status) }}</span></td>
          <td>{{ formatDate(item.plannedStart) }}</td>
          <td>{{ formatDate(item.plannedEnd) }}</td>
          <td class="actions-cell">
            <button class="sm-btn" @click="viewTrack(item.id)">轨迹</button>
            <button class="sm-btn" @click="openRoutePlan(item.id)">规划路线</button>
            <button v-if="item.status === 'planned'" class="sm-btn green" @click="startInspection(item.id)">开始</button>
            <button v-if="item.status === 'in_progress'" class="sm-btn orange" @click="completeInspection(item.id)">完成</button>
          </td>
        </tr>
        <tr v-if="!inspectionStore.inspections.length">
          <td colspan="5" class="empty-row">暂无巡检任务</td>
        </tr>
      </tbody>
    </table>

    <!-- 新建弹窗 -->
    <div v-if="showDialog" class="modal-overlay" @click.self="showDialog = false">
      <div class="modal-card">
        <h3>新建巡检任务</h3>
        <div class="form-group">
          <label>任务名称</label>
          <input v-model="createForm.title" placeholder="例：东区供水管线日常巡检" />
        </div>
        <div class="form-group">
          <label>计划开始</label>
          <input v-model="createForm.plannedStart" type="datetime-local" />
        </div>
        <div class="form-group">
          <label>计划结束</label>
          <input v-model="createForm.plannedEnd" type="datetime-local" />
        </div>
        <div class="form-group">
          <label>备注</label>
          <textarea v-model="createForm.notes" rows="3" placeholder="可选"></textarea>
        </div>
        <div class="modal-footer">
          <button class="cancel-btn" @click="showDialog = false">取消</button>
          <button class="primary-btn" @click="handleCreate" :disabled="!createForm.title.trim()">确认创建</button>
        </div>
      </div>
    </div>

    <!-- 路线规划弹窗 -->
    <div v-if="showRoutePlan" class="modal-overlay" @click.self="showRoutePlan = false">
      <div class="modal-card">
        <h3>规划巡检路线</h3>
        <p class="route-tip">添加路线途径点（坐标）</p>
        <div v-for="(wp, idx) in routeWaypoints" :key="idx" class="waypoint-row">
          <span class="wp-idx">#{{ idx + 1 }}</span>
          <input v-model.number="wp.x" placeholder="X" type="number" />
          <input v-model.number="wp.y" placeholder="Y" type="number" />
          <input v-model.number="wp.z" placeholder="Z" type="number" />
          <button class="remove-wp" @click="routeWaypoints.splice(idx, 1)">×</button>
        </div>
        <button class="sm-btn" @click="addWaypoint" style="margin-top:8px">+ 添加途径点</button>
        <div class="modal-footer">
          <button class="cancel-btn" @click="showRoutePlan = false">取消</button>
          <button class="primary-btn" @click="saveRoute" :disabled="routeWaypoints.length < 2">保存路线</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useInspectionStore } from '@/stores/inspection'

const inspectionStore = useInspectionStore()
const showDialog = ref(false)
const showRoutePlan = ref(false)
const currentInspectionId = ref('')
const createForm = ref({ title: '', plannedStart: '', plannedEnd: '', notes: '' })
const routeWaypoints = ref<{ x: number; y: number; z: number; order: number }[]>([])

const statusLabels: Record<string, string> = { planned: '已规划', in_progress: '进行中', completed: '已完成', cancelled: '已取消' }
function statusLabel(s: string) { return statusLabels[s] || s }
function formatDate(d?: string) { return d ? new Date(d).toLocaleString('zh-CN') : '-' }

async function handleCreate() {
  if (!createForm.value.title.trim()) return
  await inspectionStore.createInspection(createForm.value)
  showDialog.value = false
  createForm.value = { title: '', plannedStart: '', plannedEnd: '', notes: '' }
}

function openRoutePlan(id: string) {
  currentInspectionId.value = id
  routeWaypoints.value = [
    { x: 0, y: -2.5, z: 0, order: 1 },
    { x: 25, y: -2.5, z: 1, order: 2 }
  ]
  showRoutePlan.value = true
}

function addWaypoint() {
  const last = routeWaypoints.value[routeWaypoints.value.length - 1] || { x: 0, y: -2.5, z: 0 }
  routeWaypoints.value.push({ x: last.x + 10, y: last.y, z: last.z, order: routeWaypoints.value.length + 1 })
}

async function saveRoute() {
  await inspectionStore.planRoute(currentInspectionId.value, {
    waypoints: routeWaypoints.value,
    totalDistanceM: routeWaypoints.value.length * 15,
    estimatedDurationMin: routeWaypoints.value.length * 10
  })
  showRoutePlan.value = false
}

function viewTrack(id: string) { inspectionStore.fetchTrack(id) }
async function startInspection(id: string) { await inspectionStore.updateStatus(id, 'in_progress') }
async function completeInspection(id: string) { await inspectionStore.updateStatus(id, 'completed') }

onMounted(() => { inspectionStore.fetchInspections() })
</script>

<style scoped>
.inspections-page { padding: 24px; color: white; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.page-header h2 { font-size: 20px; }
.primary-btn { background: #4fc3f7; border: none; color: #111; padding: 8px 18px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 13px; }
.primary-btn:hover { background: #80d8ff; }
.primary-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.data-table { width: 100%; border-collapse: collapse; }
.data-table th, .data-table td { padding: 12px 14px; text-align: left; border-bottom: 1px solid rgba(255,255,255,0.06); font-size: 13px; }
.data-table th { color: #888; font-weight: normal; }
.data-table td { color: #ddd; }
.status-tag { padding: 2px 8px; border-radius: 4px; font-size: 12px; }
.status-planned { background: rgba(33,150,243,0.2); color: #4fc3f7; }
.status-in_progress { background: rgba(255,152,0,0.2); color: #ffb74d; }
.status-completed { background: rgba(76,175,80,0.2); color: #81c784; }
.status-cancelled { background: rgba(244,67,54,0.2); color: #e57373; }
.actions-cell { display: flex; gap: 6px; flex-wrap: wrap; }
.sm-btn { background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.15); color: #ccc; padding: 4px 10px; border-radius: 4px; cursor: pointer; font-size: 12px; }
.sm-btn:hover { background: rgba(255,255,255,0.15); color: white; }
.sm-btn.green { border-color: #4caf50; color: #81c784; }
.sm-btn.orange { border-color: #ff9800; color: #ffb74d; }
.empty-row { text-align: center; color: #666; padding: 40px !important; }
.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 100; }
.modal-card { background: #1e1e2e; border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; padding: 28px; min-width: 420px; max-width: 520px; }
.modal-card h3 { margin-bottom: 20px; color: white; }
.form-group { margin-bottom: 14px; }
.form-group label { display: block; color: #aaa; font-size: 13px; margin-bottom: 4px; }
.form-group input, .form-group textarea { width: 100%; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.15); border-radius: 6px; color: white; padding: 8px 10px; font-size: 14px; outline: none; }
.form-group input:focus, .form-group textarea:focus { border-color: #4fc3f7; }
.form-group textarea { resize: vertical; font-family: inherit; }
.modal-footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
.cancel-btn { background: none; border: 1px solid #555; color: #aaa; padding: 8px 16px; border-radius: 6px; cursor: pointer; }
.cancel-btn:hover { border-color: #888; color: white; }
.route-tip { color: #888; font-size: 13px; margin-bottom: 12px; }
.waypoint-row { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; }
.waypoint-row input { width: 70px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.15); border-radius: 4px; color: white; padding: 4px 6px; font-size: 13px; text-align: center; }
.wp-idx { color: #4fc3f7; font-size: 12px; width: 24px; }
.remove-wp { background: none; border: none; color: #f44336; cursor: pointer; font-size: 16px; }
</style>
