<template>
  <div class="emergency-page">
    <div class="emergency-scene">
      <div ref="containerRef" class="scene-canvas"></div>
      <div class="scene-overlay-top">
        <div v-for="e in emergencyStore.activeEmergencies" :key="e.id" class="emergency-badge" :class="`severity-${e.severity}`" @click="selectEmergency(e.id)">
          <span class="badge-dot"></span>
          {{ e.title }} - {{ EMERGENCY_SEVERITIES[e.severity]?.label }}
        </div>
      </div>
    </div>

    <div class="emergency-panel">
      <div class="panel-header">
        <h2>应急态势</h2>
        <button class="btn-declare" @click="showDeclareModal = true">宣布应急</button>
      </div>

      <div v-if="!emergencyStore.currentEmergency" class="panel-empty">
        <p>暂无选中的应急事件</p>
        <p class="hint">点击左侧标签选择事件，或宣布新应急</p>
      </div>

      <template v-else>
        <div class="status-card">
          <div class="status-header">
            <span class="severity-tag" :class="`severity-${emergencyStore.currentEmergency.severity}`">
              {{ EMERGENCY_SEVERITIES[emergencyStore.currentEmergency.severity]?.label }}
            </span>
            <span class="status-tag">{{ emergencyStore.currentEmergency.status }}</span>
          </div>
          <h3>{{ emergencyStore.currentEmergency.title }}</h3>
          <p v-if="emergencyStore.currentEmergency.description">{{ emergencyStore.currentEmergency.description }}</p>
          <div class="status-actions">
            <button v-if="emergencyStore.currentEmergency.status !== 'resolved' && emergencyStore.currentEmergency.status !== 'closed'" class="btn-action btn-escalate" @click="showEscalateModal = true">升级</button>
            <button v-if="emergencyStore.currentEmergency.status !== 'resolved' && emergencyStore.currentEmergency.status !== 'closed'" class="btn-action btn-resolve" @click="showResolveModal = true">解决</button>
            <button v-if="emergencyStore.currentEmergency.status === 'resolved'" class="btn-action" @click="handleClose">关闭</button>
          </div>
        </div>

        <div class="personnel-section">
          <div class="section-header">
            <h4>现场人员</h4>
            <button class="btn-sm" @click="showDispatchModal = true">+ 派遣</button>
          </div>
          <div v-for="p in emergencyStore.currentEmergency.personnel" :key="p.id" class="personnel-item">
            <span class="person-dot" :class="`status-${p.status}`"></span>
            <span class="person-name">{{ p.name }}</span>
            <span class="person-role">{{ p.role || '现场' }}</span>
            <span class="person-status">{{ PERSONNEL_STATUSES[p.status]?.label }}</span>
          </div>
        </div>

        <div class="timeline-section">
          <h4>事件时间线</h4>
          <div v-for="ev in emergencyStore.currentEmergency.events" :key="ev.id" class="timeline-item">
            <span class="timeline-time">{{ formatTime(ev.createdAt) }}</span>
            <span class="timeline-desc">{{ ev.description }}</span>
          </div>
        </div>
      </template>
    </div>

    <!-- Declare Modal -->
    <div v-if="showDeclareModal" class="modal-overlay" @click.self="showDeclareModal = false">
      <div class="modal-content">
        <h3>宣布应急事件</h3>
        <div class="form-group">
          <label>标题</label>
          <input v-model="declareForm.title" type="text" placeholder="应急事件标题" />
        </div>
        <div class="form-group">
          <label>级别</label>
          <select v-model="declareForm.severity">
            <option value="level4">IV级(一般)</option>
            <option value="level3">III级(较大)</option>
            <option value="level2">II级(重大)</option>
            <option value="level1">I级(特大)</option>
          </select>
        </div>
        <div class="form-group">
          <label>描述</label>
          <textarea v-model="declareForm.description" rows="3" placeholder="事件描述"></textarea>
        </div>
        <div class="modal-actions">
          <button class="btn-cancel" @click="showDeclareModal = false">取消</button>
          <button class="btn-confirm" @click="handleDeclare">确认宣布</button>
        </div>
      </div>
    </div>

    <!-- Escalate Modal -->
    <div v-if="showEscalateModal" class="modal-overlay" @click.self="showEscalateModal = false">
      <div class="modal-content">
        <h3>升级应急事件</h3>
        <div class="form-group">
          <label>新级别</label>
          <select v-model="escalateForm.severity">
            <option value="level3">III级(较大)</option>
            <option value="level2">II级(重大)</option>
            <option value="level1">I级(特大)</option>
          </select>
        </div>
        <div class="form-group">
          <label>原因</label>
          <textarea v-model="escalateForm.reason" rows="2" placeholder="升级原因"></textarea>
        </div>
        <div class="modal-actions">
          <button class="btn-cancel" @click="showEscalateModal = false">取消</button>
          <button class="btn-confirm" @click="handleEscalate">确认升级</button>
        </div>
      </div>
    </div>

    <!-- Resolve Modal -->
    <div v-if="showResolveModal" class="modal-overlay" @click.self="showResolveModal = false">
      <div class="modal-content">
        <h3>解决应急事件</h3>
        <div class="form-group">
          <label>处置说明</label>
          <textarea v-model="resolveNotes" rows="3" placeholder="处置过程和结果"></textarea>
        </div>
        <div class="modal-actions">
          <button class="btn-cancel" @click="showResolveModal = false">取消</button>
          <button class="btn-confirm" @click="handleResolve">确认解决</button>
        </div>
      </div>
    </div>

    <!-- Dispatch Modal -->
    <div v-if="showDispatchModal" class="modal-overlay" @click.self="showDispatchModal = false">
      <div class="modal-content">
        <h3>派遣人员</h3>
        <div class="form-group">
          <label>姓名</label>
          <input v-model="dispatchForm.name" type="text" placeholder="人员姓名" />
        </div>
        <div class="form-group">
          <label>角色</label>
          <input v-model="dispatchForm.role" type="text" placeholder="如: 维修工程师" />
        </div>
        <div class="modal-actions">
          <button class="btn-cancel" @click="showDispatchModal = false">取消</button>
          <button class="btn-confirm" @click="handleDispatch">确认派遣</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { useEmergencyStore } from '@/stores/emergency'
import { useWebSocket } from '@/composables/useWebSocket'
import { useThreeScene } from '@/composables/useThreeScene'
import { EMERGENCY_SEVERITIES, PERSONNEL_STATUSES } from '@pipeline/shared/constants'
import type { EmergencySeverity } from '@pipeline/shared'

const emergencyStore = useEmergencyStore()
const containerRef = ref<HTMLElement | null>(null)
const { scene } = useThreeScene(containerRef)
const { connect, disconnect, on } = useWebSocket()

const showDeclareModal = ref(false)
const showEscalateModal = ref(false)
const showResolveModal = ref(false)
const showDispatchModal = ref(false)

const declareForm = ref({ title: '', severity: 'level3' as EmergencySeverity, description: '' })
const escalateForm = ref({ severity: 'level2' as EmergencySeverity, reason: '' })
const resolveNotes = ref('')
const dispatchForm = ref({ name: '', role: '' })

onMounted(async () => {
  await emergencyStore.fetchActive()
  connect()
  on('emergency:declared', (data) => emergencyStore.handleRealtimeEvent('emergency:declared', data))
  on('emergency:escalated', (data) => emergencyStore.handleRealtimeEvent('emergency:escalated', data))
  on('emergency:resolved', (data) => emergencyStore.handleRealtimeEvent('emergency:resolved', data))
  on('emergency:personnel_moved', (data) => emergencyStore.handleRealtimeEvent('emergency:personnel_moved', data))
  on('emergency:updated', (data) => emergencyStore.handleRealtimeEvent('emergency:updated', data))
})

onBeforeUnmount(() => {
  disconnect()
})

async function selectEmergency(id: string) {
  await emergencyStore.fetchById(id)
}

async function handleDeclare() {
  await emergencyStore.declare(declareForm.value)
  showDeclareModal.value = false
  declareForm.value = { title: '', severity: 'level3', description: '' }
}

async function handleEscalate() {
  if (!emergencyStore.currentEmergency) return
  await emergencyStore.escalate(emergencyStore.currentEmergency.id, escalateForm.value)
  showEscalateModal.value = false
  escalateForm.value = { severity: 'level2', reason: '' }
}

async function handleResolve() {
  if (!emergencyStore.currentEmergency) return
  await emergencyStore.resolve(emergencyStore.currentEmergency.id, { resolutionNotes: resolveNotes.value })
  showResolveModal.value = false
  resolveNotes.value = ''
}

async function handleClose() {
  if (!emergencyStore.currentEmergency) return
  await emergencyStore.close(emergencyStore.currentEmergency.id)
}

async function handleDispatch() {
  if (!emergencyStore.currentEmergency) return
  await emergencyStore.dispatchPersonnel(emergencyStore.currentEmergency.id, dispatchForm.value)
  showDispatchModal.value = false
  dispatchForm.value = { name: '', role: '' }
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

void scene
</script>

<style scoped>
.emergency-page { display: flex; height: 100%; background: #0f0f1a; }
.emergency-scene { flex: 1; position: relative; }
.scene-canvas { width: 100%; height: 100%; }
.scene-overlay-top { position: absolute; top: 12px; left: 12px; display: flex; flex-wrap: wrap; gap: 8px; z-index: 10; }
.emergency-badge { display: flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 6px; font-size: 12px; cursor: pointer; background: rgba(0,0,0,0.8); border: 1px solid rgba(255,255,255,0.15); color: #ddd; transition: all 0.2s; }
.emergency-badge:hover { border-color: #4fc3f7; }
.badge-dot { width: 8px; height: 8px; border-radius: 50%; animation: pulse 1.5s infinite; }
.severity-level1 .badge-dot, .severity-level1 { border-color: #D32F2F; }
.severity-level1 .badge-dot { background: #D32F2F; }
.severity-level2 .badge-dot, .severity-level2 { border-color: #F44336; }
.severity-level2 .badge-dot { background: #F44336; }
.severity-level3 .badge-dot, .severity-level3 { border-color: #FF9800; }
.severity-level3 .badge-dot { background: #FF9800; }
.severity-level4 .badge-dot, .severity-level4 { border-color: #FFC107; }
.severity-level4 .badge-dot { background: #FFC107; }
@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.4; } }

.emergency-panel { width: 380px; background: #1e1e2e; border-left: 1px solid rgba(255,255,255,0.08); overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
.panel-header { display: flex; justify-content: space-between; align-items: center; }
.panel-header h2 { color: #fff; font-size: 18px; margin: 0; }
.btn-declare { background: #F44336; color: #fff; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-size: 13px; }
.btn-declare:hover { background: #D32F2F; }

.panel-empty { text-align: center; color: #666; padding: 40px 20px; }
.panel-empty .hint { font-size: 12px; margin-top: 8px; }

.status-card { background: rgba(255,255,255,0.04); border-radius: 8px; padding: 14px; border: 1px solid rgba(255,255,255,0.08); }
.status-header { display: flex; gap: 8px; margin-bottom: 8px; }
.severity-tag { padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; }
.severity-tag.severity-level1 { background: rgba(211,47,47,0.2); color: #F44336; }
.severity-tag.severity-level2 { background: rgba(244,67,54,0.2); color: #EF5350; }
.severity-tag.severity-level3 { background: rgba(255,152,0,0.2); color: #FF9800; }
.severity-tag.severity-level4 { background: rgba(255,193,7,0.2); color: #FFC107; }
.status-tag { padding: 2px 8px; border-radius: 4px; font-size: 11px; background: rgba(79,195,247,0.15); color: #4fc3f7; }
.status-card h3 { color: #eee; font-size: 15px; margin: 0 0 6px; }
.status-card p { color: #999; font-size: 13px; margin: 0; }
.status-actions { display: flex; gap: 8px; margin-top: 12px; }
.btn-action { padding: 6px 14px; border-radius: 5px; font-size: 12px; border: 1px solid rgba(255,255,255,0.2); background: transparent; color: #ccc; cursor: pointer; }
.btn-action:hover { border-color: #4fc3f7; color: #4fc3f7; }
.btn-escalate { border-color: #FF9800; color: #FF9800; }
.btn-resolve { border-color: #4CAF50; color: #4CAF50; }

.personnel-section, .timeline-section { background: rgba(255,255,255,0.03); border-radius: 8px; padding: 12px; }
.section-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
.section-header h4, .timeline-section h4 { color: #ccc; font-size: 14px; margin: 0; }
.btn-sm { background: transparent; border: 1px solid rgba(79,195,247,0.4); color: #4fc3f7; padding: 3px 10px; border-radius: 4px; font-size: 12px; cursor: pointer; }
.personnel-item { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid rgba(255,255,255,0.04); font-size: 13px; }
.person-dot { width: 8px; height: 8px; border-radius: 50%; }
.person-dot.status-dispatched { background: #FF9800; }
.person-dot.status-en_route { background: #2196F3; }
.person-dot.status-on_site { background: #4CAF50; }
.person-dot.status-completed { background: #9E9E9E; }
.person-name { color: #eee; flex: 1; }
.person-role { color: #888; font-size: 11px; }
.person-status { color: #4fc3f7; font-size: 11px; }

.timeline-section h4 { margin-bottom: 10px; }
.timeline-item { display: flex; gap: 10px; padding: 5px 0; border-left: 2px solid rgba(79,195,247,0.3); padding-left: 10px; margin-left: 4px; }
.timeline-time { color: #888; font-size: 11px; white-space: nowrap; min-width: 70px; }
.timeline-desc { color: #ccc; font-size: 12px; }

.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 1000; display: flex; align-items: center; justify-content: center; }
.modal-content { background: #1e1e2e; border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 24px; min-width: 380px; max-width: 500px; }
.modal-content h3 { color: #fff; margin: 0 0 16px; font-size: 16px; }
.form-group { margin-bottom: 14px; }
.form-group label { display: block; color: #aaa; font-size: 12px; margin-bottom: 4px; }
.form-group input, .form-group select, .form-group textarea { width: 100%; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.15); border-radius: 5px; padding: 8px 10px; color: #eee; font-size: 13px; box-sizing: border-box; }
.form-group textarea { resize: vertical; }
.modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
.btn-cancel { background: transparent; border: 1px solid rgba(255,255,255,0.2); color: #ccc; padding: 8px 18px; border-radius: 5px; cursor: pointer; }
.btn-confirm { background: #4fc3f7; color: #000; border: none; padding: 8px 18px; border-radius: 5px; cursor: pointer; font-weight: 600; }
.btn-confirm:hover { background: #81d4fa; }
</style>
