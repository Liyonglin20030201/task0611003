<template>
  <div class="reports-page">
    <div class="page-header">
      <h1>事件报告</h1>
      <div class="header-actions">
        <select v-model="filterStatus" class="filter-select" @change="loadReports">
          <option value="">全部状态</option>
          <option value="draft">草稿</option>
          <option value="review">审核中</option>
          <option value="final">已定稿</option>
          <option value="archived">归档</option>
        </select>
        <button class="btn-generate" @click="showGenerateModal = true">从应急生成</button>
        <button class="btn-create" @click="showCreateModal = true">新建报告</button>
      </div>
    </div>

    <div class="reports-table">
      <table>
        <thead>
          <tr>
            <th>标题</th>
            <th>状态</th>
            <th>响应时间</th>
            <th>创建时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in reportStore.reports" :key="r.id">
            <td class="cell-title">{{ r.title }}</td>
            <td><span class="status-badge" :class="`status-${r.status}`">{{ statusLabel(r.status) }}</span></td>
            <td>{{ r.metrics?.totalDurationMin ? `${r.metrics.totalDurationMin}min` : '-' }}</td>
            <td class="cell-time">{{ formatDate(r.createdAt) }}</td>
            <td class="cell-actions">
              <button class="btn-sm" @click="viewReport(r.id)">查看</button>
              <button class="btn-sm" @click="reportStore.exportPdf(r.id)">PDF</button>
              <button v-if="r.status === 'draft'" class="btn-sm btn-danger" @click="handleDelete(r.id)">删除</button>
            </td>
          </tr>
        </tbody>
      </table>
      <div v-if="!reportStore.reports.length" class="empty">暂无报告</div>
    </div>

    <!-- Report Detail Panel -->
    <div v-if="reportStore.currentReport" class="report-detail">
      <div class="detail-header">
        <h2>{{ reportStore.currentReport.title }}</h2>
        <div class="detail-actions">
          <button v-if="reportStore.currentReport.status === 'draft'" class="btn-sm" @click="submitForReview">提交审核</button>
          <button v-if="reportStore.currentReport.status === 'review'" class="btn-sm" @click="finalizeReport">定稿</button>
          <button class="btn-sm" @click="reportStore.exportPdf(reportStore.currentReport.id)">导出PDF</button>
          <button class="btn-close" @click="reportStore.currentReport = null">&times;</button>
        </div>
      </div>

      <div class="detail-body">
        <section v-if="reportStore.currentReport.summary" class="section">
          <h4>概要</h4>
          <p>{{ reportStore.currentReport.summary }}</p>
        </section>

        <section v-if="reportStore.currentReport.timeline?.length" class="section">
          <h4>时间线</h4>
          <div class="timeline">
            <div v-for="(entry, i) in reportStore.currentReport.timeline" :key="i" class="timeline-entry">
              <span class="tl-time">{{ formatTime(entry.timestamp) }}</span>
              <span class="tl-dot" :class="`type-${entry.type}`"></span>
              <span class="tl-desc">{{ entry.description }}</span>
            </div>
          </div>
        </section>

        <section v-if="reportStore.currentReport.metrics" class="section">
          <h4>响应指标</h4>
          <div class="metrics-grid">
            <div v-if="reportStore.currentReport.metrics.totalDurationMin != null" class="metric-card">
              <span class="metric-value">{{ reportStore.currentReport.metrics.totalDurationMin }}</span>
              <span class="metric-label">总时长(分)</span>
            </div>
            <div v-if="reportStore.currentReport.metrics.detectionToAckMin != null" class="metric-card">
              <span class="metric-value">{{ reportStore.currentReport.metrics.detectionToAckMin }}</span>
              <span class="metric-label">发现→确认</span>
            </div>
            <div v-if="reportStore.currentReport.metrics.dispatchToArrivalMin != null" class="metric-card">
              <span class="metric-value">{{ reportStore.currentReport.metrics.dispatchToArrivalMin }}</span>
              <span class="metric-label">派遣→到达</span>
            </div>
            <div v-if="reportStore.currentReport.metrics.alertCount != null" class="metric-card">
              <span class="metric-value">{{ reportStore.currentReport.metrics.alertCount }}</span>
              <span class="metric-label">告警数</span>
            </div>
            <div v-if="reportStore.currentReport.metrics.personnelCount != null" class="metric-card">
              <span class="metric-value">{{ reportStore.currentReport.metrics.personnelCount }}</span>
              <span class="metric-label">参与人数</span>
            </div>
          </div>
        </section>

        <section class="section editable-section">
          <h4>根因分析</h4>
          <textarea v-model="editFields.rootCause" rows="3" placeholder="输入根因分析..." @blur="saveField('rootCause')"></textarea>
        </section>

        <section class="section editable-section">
          <h4>改进建议</h4>
          <textarea v-model="editFields.recommendations" rows="3" placeholder="输入改进建议..." @blur="saveField('recommendations')"></textarea>
        </section>

        <section class="section editable-section">
          <h4>经验教训</h4>
          <textarea v-model="editFields.lessonsLearned" rows="3" placeholder="输入经验教训..." @blur="saveField('lessonsLearned')"></textarea>
        </section>
      </div>
    </div>

    <!-- Generate Modal -->
    <div v-if="showGenerateModal" class="modal-overlay" @click.self="showGenerateModal = false">
      <div class="modal-content">
        <h3>从应急事件生成报告</h3>
        <div class="form-group">
          <label>应急事件ID</label>
          <input v-model="generateForm.emergencyId" placeholder="输入应急事件ID" />
        </div>
        <div class="form-group">
          <label class="checkbox-label"><input v-model="generateForm.includeAlertDetails" type="checkbox" /> 包含告警详情</label>
        </div>
        <div class="form-group">
          <label class="checkbox-label"><input v-model="generateForm.includeSensorReadings" type="checkbox" /> 包含传感器读数</label>
        </div>
        <div class="modal-actions">
          <button class="btn-cancel" @click="showGenerateModal = false">取消</button>
          <button class="btn-confirm" :disabled="reportStore.generating" @click="handleGenerate">
            {{ reportStore.generating ? '生成中...' : '生成报告' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Create Modal -->
    <div v-if="showCreateModal" class="modal-overlay" @click.self="showCreateModal = false">
      <div class="modal-content">
        <h3>新建报告</h3>
        <div class="form-group">
          <label>标题</label>
          <input v-model="createForm.title" placeholder="报告标题" />
        </div>
        <div class="form-group">
          <label>概要</label>
          <textarea v-model="createForm.summary" rows="3" placeholder="报告概要"></textarea>
        </div>
        <div class="modal-actions">
          <button class="btn-cancel" @click="showCreateModal = false">取消</button>
          <button class="btn-confirm" @click="handleCreate">创建</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, watch } from 'vue'
import { useEventReportStore } from '@/stores/eventReport'

const reportStore = useEventReportStore()

const filterStatus = ref('')
const showGenerateModal = ref(false)
const showCreateModal = ref(false)

const generateForm = reactive({ emergencyId: '', includeAlertDetails: true, includeSensorReadings: true })
const createForm = reactive({ title: '', summary: '' })
const editFields = reactive({ rootCause: '', recommendations: '', lessonsLearned: '' })

onMounted(() => loadReports())

watch(() => reportStore.currentReport, (report) => {
  if (report) {
    editFields.rootCause = report.rootCause || ''
    editFields.recommendations = report.recommendations || ''
    editFields.lessonsLearned = report.lessonsLearned || ''
  }
})

async function loadReports() {
  await reportStore.fetchAll(filterStatus.value ? { status: filterStatus.value as never } : undefined)
}

async function viewReport(id: string) {
  await reportStore.fetchById(id)
}

async function handleGenerate() {
  if (!generateForm.emergencyId) return
  await reportStore.generateFromEmergency(generateForm)
  showGenerateModal.value = false
  generateForm.emergencyId = ''
}

async function handleCreate() {
  if (!createForm.title) return
  await reportStore.create(createForm)
  showCreateModal.value = false
  createForm.title = ''
  createForm.summary = ''
}

async function handleDelete(id: string) {
  await reportStore.deleteReport(id)
}

async function submitForReview() {
  if (!reportStore.currentReport) return
  await reportStore.updateStatus(reportStore.currentReport.id, 'review')
}

async function finalizeReport() {
  if (!reportStore.currentReport) return
  await reportStore.updateStatus(reportStore.currentReport.id, 'final')
}

async function saveField(field: 'rootCause' | 'recommendations' | 'lessonsLearned') {
  if (!reportStore.currentReport) return
  await reportStore.update(reportStore.currentReport.id, { [field]: editFields[field] })
}

function statusLabel(s: string) {
  const map: Record<string, string> = { draft: '草稿', review: '审核中', final: '已定稿', archived: '归档' }
  return map[s] || s
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('zh-CN')
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
}
</script>

<style scoped>
.reports-page { padding: 20px; max-width: 1200px; margin: 0 auto; }
.page-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.page-header h1 { color: #fff; font-size: 20px; margin: 0; }
.header-actions { display: flex; gap: 10px; }
.filter-select { background: #1e1e2e; color: #ccc; border: 1px solid rgba(255,255,255,0.15); padding: 6px 12px; border-radius: 5px; }
.btn-generate { background: rgba(79,195,247,0.12); border: 1px solid #4fc3f7; color: #4fc3f7; padding: 6px 14px; border-radius: 5px; cursor: pointer; font-size: 13px; }
.btn-create { background: #4fc3f7; color: #000; border: none; padding: 6px 14px; border-radius: 5px; cursor: pointer; font-size: 13px; font-weight: 600; }

.reports-table { background: #1e1e2e; border-radius: 8px; overflow: hidden; }
table { width: 100%; border-collapse: collapse; }
thead { background: rgba(255,255,255,0.03); }
th { text-align: left; padding: 10px 14px; color: #888; font-size: 12px; font-weight: 500; border-bottom: 1px solid rgba(255,255,255,0.06); }
td { padding: 10px 14px; color: #ccc; font-size: 13px; border-bottom: 1px solid rgba(255,255,255,0.04); }
.cell-title { color: #eee; font-weight: 500; }
.cell-time { color: #888; font-size: 12px; }
.cell-actions { display: flex; gap: 6px; }
.status-badge { padding: 2px 8px; border-radius: 3px; font-size: 11px; }
.status-draft { background: rgba(255,152,0,0.15); color: #FF9800; }
.status-review { background: rgba(33,150,243,0.15); color: #2196F3; }
.status-final { background: rgba(76,175,80,0.15); color: #4CAF50; }
.status-archived { background: rgba(158,158,158,0.15); color: #9E9E9E; }
.btn-sm { padding: 4px 10px; border-radius: 4px; font-size: 11px; background: transparent; border: 1px solid rgba(255,255,255,0.15); color: #ccc; cursor: pointer; }
.btn-sm:hover { border-color: #4fc3f7; color: #4fc3f7; }
.btn-danger { border-color: #F44336; color: #F44336; }
.empty { text-align: center; color: #666; padding: 40px; }

.report-detail { margin-top: 20px; background: #1e1e2e; border-radius: 10px; padding: 20px; }
.detail-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.detail-header h2 { color: #fff; font-size: 17px; margin: 0; }
.detail-actions { display: flex; gap: 8px; }
.btn-close { background: none; border: none; color: #888; font-size: 22px; cursor: pointer; }

.section { margin-bottom: 20px; }
.section h4 { color: #aaa; font-size: 13px; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 0.5px; }
.section p { color: #ccc; font-size: 13px; margin: 0; }

.timeline { border-left: 2px solid rgba(79,195,247,0.3); padding-left: 16px; margin-left: 6px; }
.timeline-entry { display: flex; align-items: flex-start; gap: 10px; margin-bottom: 8px; position: relative; }
.tl-time { color: #888; font-size: 11px; min-width: 90px; }
.tl-dot { width: 8px; height: 8px; border-radius: 50%; background: #4fc3f7; margin-top: 4px; position: absolute; left: -21px; }
.tl-dot.type-alert_triggered { background: #F44336; }
.tl-dot.type-escalated { background: #FF9800; }
.tl-dot.type-resolved { background: #4CAF50; }
.tl-dot.type-personnel_dispatched { background: #2196F3; }
.tl-desc { color: #ccc; font-size: 12px; }

.metrics-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; }
.metric-card { background: rgba(255,255,255,0.03); border-radius: 6px; padding: 12px; text-align: center; }
.metric-value { display: block; color: #4fc3f7; font-size: 22px; font-weight: 600; }
.metric-label { display: block; color: #888; font-size: 11px; margin-top: 4px; }

.editable-section textarea { width: 100%; background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.1); border-radius: 5px; padding: 10px; color: #ddd; font-size: 13px; font-family: inherit; box-sizing: border-box; resize: vertical; }

.modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); z-index: 1000; display: flex; align-items: center; justify-content: center; }
.modal-content { background: #1e1e2e; border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 24px; min-width: 400px; }
.modal-content h3 { color: #fff; margin: 0 0 16px; font-size: 16px; }
.form-group { margin-bottom: 14px; }
.form-group label { display: block; color: #aaa; font-size: 12px; margin-bottom: 4px; }
.form-group input, .form-group textarea { width: 100%; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.15); border-radius: 5px; padding: 8px 10px; color: #eee; font-size: 13px; box-sizing: border-box; }
.form-group textarea { resize: vertical; font-family: inherit; }
.checkbox-label { display: flex; align-items: center; gap: 6px; color: #ccc; font-size: 13px; cursor: pointer; }
.modal-actions { display: flex; justify-content: flex-end; gap: 10px; margin-top: 18px; }
.btn-cancel { background: transparent; border: 1px solid rgba(255,255,255,0.2); color: #ccc; padding: 8px 18px; border-radius: 5px; cursor: pointer; }
.btn-confirm { background: #4fc3f7; color: #000; border: none; padding: 8px 18px; border-radius: 5px; cursor: pointer; font-weight: 600; }
.btn-confirm:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
