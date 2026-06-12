<template>
  <div class="import-page">
    <h2>数据导入</h2>
    <div class="import-card">
      <div class="upload-area" @click="triggerFileInput" @dragover.prevent @drop.prevent="handleDrop">
        <input ref="fileInputRef" type="file" accept=".csv,.geojson,.json" @change="handleFileSelect" hidden />
        <p class="upload-icon">📁</p>
        <p v-if="!selectedFile">将文件拖拽至此，或点击选择</p>
        <p v-else class="file-selected">已选择: {{ selectedFile.name }} ({{ (selectedFile.size / 1024).toFixed(1) }}KB)</p>
        <p class="upload-hint">支持 CSV, GeoJSON 格式</p>
      </div>
      <button class="primary-btn" :disabled="!selectedFile || uploading" @click="handleUpload" style="margin-top:16px; width:100%">
        {{ uploading ? '导入中...' : '开始导入' }}
      </button>
    </div>

    <div v-if="importTask" class="progress-card">
      <h4>导入进度</h4>
      <div class="progress-bar-wrap">
        <div class="progress-bar" :style="{ width: progressPercent + '%' }" :class="progressClass"></div>
      </div>
      <p>状态: <strong :class="`st-${importTask.status}`">{{ importTask.status }}</strong></p>
      <p>已处理: {{ importTask.processedRecords || 0 }} / {{ importTask.totalRecords || '计算中' }}</p>
      <p v-if="importTask.errorRecords">错误记录: {{ importTask.errorRecords }}</p>
      <div v-if="importTask.errors?.length" class="error-list">
        <p v-for="(err, i) in importTask.errors.slice(0, 10)" :key="i" class="error-item">行 {{ err.row }}: {{ err.message }}</p>
      </div>
    </div>

    <div class="format-help">
      <h4>CSV 格式要求</h4>
      <pre>name,type,diameter,depth,path_points
"供水管A","water",0.3,2.5,"[{""x"":0,""y"":-2.5,""z"":0},{""x"":10,""y"":-2.5,""z"":0}]"</pre>
      <p class="hint">type 可选值: water, gas, sewage, drainage, telecom</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import axios from 'axios'
import { useWebSocket } from '@/composables/useWebSocket'

const fileInputRef = ref<HTMLInputElement | null>(null)
const selectedFile = ref<File | null>(null)
const uploading = ref(false)
const importTask = ref<any>(null)
const { connect, on } = useWebSocket()

const progressPercent = computed(() => {
  if (!importTask.value?.totalRecords) return importTask.value?.status === 'completed' ? 100 : 0
  return Math.round((importTask.value.processedRecords / importTask.value.totalRecords) * 100)
})
const progressClass = computed(() => {
  if (importTask.value?.status === 'completed') return 'success'
  if (importTask.value?.status === 'failed') return 'error'
  return ''
})

function triggerFileInput() { fileInputRef.value?.click() }
function handleFileSelect(e: Event) { selectedFile.value = (e.target as HTMLInputElement).files?.[0] || null }
function handleDrop(e: DragEvent) { selectedFile.value = e.dataTransfer?.files?.[0] || null }

async function handleUpload() {
  if (!selectedFile.value) return
  uploading.value = true
  const formData = new FormData()
  formData.append('file', selectedFile.value)

  try {
    const res = await axios.post('/api/import/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } })
    importTask.value = { id: res.data.taskId, status: res.data.status, processedRecords: 0, errorRecords: 0, errors: [] }

    const socket = connect()
    if (socket) {
      on('import:progress', (data: any) => {
        if (data.taskId === importTask.value?.id) {
          importTask.value = { ...importTask.value, ...data }
        }
      })
    }
  } catch (e: any) {
    importTask.value = { status: 'failed', errors: [{ row: 0, message: e.response?.data?.error || '上传失败' }] }
  } finally {
    uploading.value = false
  }
}
</script>

<style scoped>
.import-page { padding: 24px; color: white; }
.import-card, .progress-card, .format-help { background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.08); border-radius: 10px; padding: 20px; margin: 16px 0; }
.upload-area { border: 2px dashed rgba(255,255,255,0.15); border-radius: 8px; padding: 40px 20px; text-align: center; cursor: pointer; transition: border-color 0.2s; }
.upload-area:hover { border-color: #4fc3f7; }
.upload-icon { font-size: 32px; margin-bottom: 8px; }
.file-selected { color: #4fc3f7; }
.upload-hint { color: #666; font-size: 13px; margin-top: 8px; }
.primary-btn { background: #4fc3f7; border: none; color: #111; padding: 10px 18px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 14px; }
.primary-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.progress-card h4 { margin-bottom: 12px; }
.progress-bar-wrap { height: 8px; background: rgba(255,255,255,0.1); border-radius: 4px; overflow: hidden; margin-bottom: 12px; }
.progress-bar { height: 100%; background: #4fc3f7; transition: width 0.3s; border-radius: 4px; }
.progress-bar.success { background: #4caf50; }
.progress-bar.error { background: #f44336; }
.progress-card p { margin: 4px 0; font-size: 13px; color: #ccc; }
.st-completed { color: #81c784 !important; }
.st-failed { color: #ef5350 !important; }
.st-processing { color: #4fc3f7 !important; }
.error-list { margin-top: 10px; max-height: 150px; overflow-y: auto; }
.error-item { color: #ef5350; font-size: 12px; margin: 3px 0; }
.format-help h4 { color: #ccc; margin-bottom: 8px; }
.format-help pre { background: rgba(0,0,0,0.3); padding: 12px; border-radius: 4px; font-size: 12px; color: #4fc3f7; overflow-x: auto; }
.hint { color: #666; font-size: 12px; margin-top: 8px; }
</style>
