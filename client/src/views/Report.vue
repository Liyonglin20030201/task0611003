<template>
  <div class="report-page">
    <h2>报表导出</h2>
    <div class="report-card">
      <div class="form-group">
        <label>报表类型</label>
        <select v-model="form.type" class="form-input">
          <option value="inspection">巡检报告</option>
          <option value="alert">告警报告</option>
          <option value="pipeline">管线统计</option>
        </select>
      </div>
      <div class="form-group">
        <label>导出格式</label>
        <div class="radio-group">
          <label class="radio-label"><input type="radio" v-model="form.format" value="pdf" /> PDF</label>
          <label class="radio-label"><input type="radio" v-model="form.format" value="excel" /> Excel</label>
        </div>
      </div>
      <div class="form-group">
        <label>开始时间</label>
        <input v-model="form.startDate" type="date" class="form-input" />
      </div>
      <div class="form-group">
        <label>结束时间</label>
        <input v-model="form.endDate" type="date" class="form-input" />
      </div>
      <button class="primary-btn export-btn" :disabled="exporting" @click="handleExport">
        {{ exporting ? '生成中...' : '生成报表' }}
      </button>
      <p v-if="exportSuccess" class="success-msg">报表已下载</p>
      <p v-if="exportError" class="error-msg">{{ exportError }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import axios from 'axios'

const form = ref({ type: 'inspection', format: 'pdf', startDate: '', endDate: '' })
const exporting = ref(false)
const exportSuccess = ref(false)
const exportError = ref('')

async function handleExport() {
  exporting.value = true
  exportSuccess.value = false
  exportError.value = ''
  try {
    const res = await axios.post('/api/export/report', {
      type: form.value.type,
      format: form.value.format,
      startDate: form.value.startDate || undefined,
      endDate: form.value.endDate || undefined
    }, { responseType: 'blob' })

    const ext = form.value.format === 'pdf' ? 'pdf' : 'xlsx'
    const url = URL.createObjectURL(res.data)
    const a = document.createElement('a')
    a.href = url
    a.download = `report_${form.value.type}_${Date.now()}.${ext}`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
    exportSuccess.value = true
  } catch (e: any) {
    exportError.value = '导出失败: ' + (e.message || '未知错误')
  } finally {
    exporting.value = false
  }
}
</script>

<style scoped>
.report-page { padding: 24px; color: white; }
.report-card { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 28px; margin-top: 16px; max-width: 460px; }
.form-group { margin-bottom: 16px; }
.form-group label { display: block; color: #aaa; font-size: 13px; margin-bottom: 6px; }
.form-input { width: 100%; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.15); border-radius: 6px; color: white; padding: 8px 10px; font-size: 14px; outline: none; }
.form-input:focus { border-color: #4fc3f7; }
.form-input option { background: #1e1e2e; }
.radio-group { display: flex; gap: 20px; }
.radio-label { display: flex; align-items: center; gap: 5px; color: #ddd; cursor: pointer; font-size: 14px; }
.primary-btn { background: #4fc3f7; border: none; color: #111; padding: 10px 24px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 14px; }
.primary-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.export-btn { width: 100%; margin-top: 8px; }
.success-msg { color: #81c784; margin-top: 12px; font-size: 14px; text-align: center; }
.error-msg { color: #ef5350; margin-top: 12px; font-size: 14px; text-align: center; }
</style>
