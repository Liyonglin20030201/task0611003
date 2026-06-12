<template>
  <div class="mobile-page">
    <div class="mobile-header">
      <h1>移动巡检</h1>
      <div class="sync-indicator" :class="{ online: store.online, syncing: store.syncing }">
        <span class="sync-dot"></span>
        <span v-if="store.syncing">同步中...</span>
        <span v-else-if="!store.online">离线</span>
        <span v-else-if="store.pendingCount > 0">{{ store.pendingCount }} 条待同步</span>
        <span v-else>已同步</span>
        <button v-if="store.online && store.pendingCount > 0" class="btn-sync" @click="store.syncAll()">同步</button>
      </div>
    </div>

    <!-- New Record Form -->
    <div class="record-form">
      <div class="form-group">
        <label>检查点</label>
        <input v-model="form.checkpointName" type="text" placeholder="如：阀门井 #3" />
      </div>

      <div class="form-group">
        <label>定位</label>
        <div class="position-row">
          <button class="btn-gps" :disabled="locating" @click="getLocation">
            {{ locating ? '定位中...' : '获取GPS' }}
          </button>
          <span v-if="form.position" class="pos-text">
            {{ form.position.lat.toFixed(6) }}, {{ form.position.lng.toFixed(6) }}
            <span v-if="form.position.accuracy">({{ Math.round(form.position.accuracy) }}m)</span>
          </span>
          <span v-else class="pos-text pos-empty">未定位</span>
        </div>
      </div>

      <div class="form-group">
        <label>现场照片</label>
        <div class="photo-section">
          <label class="photo-capture-btn">
            拍照
            <input type="file" accept="image/*" capture="environment" hidden @change="handlePhoto" />
          </label>
          <div class="photo-previews">
            <div v-for="p in capturedPhotos" :key="p.id" class="photo-thumb">
              <img :src="p.url" alt="preview" />
            </div>
          </div>
        </div>
      </div>

      <div class="form-group">
        <label>巡检记录</label>
        <textarea v-model="form.notes" rows="3" placeholder="现场情况描述..."></textarea>
      </div>

      <div class="form-group">
        <label>状态</label>
        <div class="status-radios">
          <label class="radio-item" :class="{ active: form.status === 'normal' }">
            <input v-model="form.status" type="radio" value="normal" hidden />
            正常
          </label>
          <label class="radio-item issue" :class="{ active: form.status === 'issue_found' }">
            <input v-model="form.status" type="radio" value="issue_found" hidden />
            异常
          </label>
          <label class="radio-item critical" :class="{ active: form.status === 'critical' }">
            <input v-model="form.status" type="radio" value="critical" hidden />
            严重
          </label>
        </div>
      </div>

      <button class="btn-submit" @click="submitRecord">保存记录</button>
    </div>

    <!-- Record History -->
    <div class="record-list">
      <h3>本次巡检记录 ({{ store.records.length }})</h3>
      <div v-for="r in store.records" :key="r.id" class="record-card" :class="`status-${r.status}`">
        <div class="record-header">
          <span class="record-checkpoint">{{ r.checkpointName || '未命名' }}</span>
          <span class="record-sync" :class="`sync-${r.syncStatus}`">
            {{ syncLabel(r.syncStatus) }}
          </span>
        </div>
        <p v-if="r.notes" class="record-notes">{{ r.notes }}</p>
        <div class="record-meta">
          <span>{{ formatTime(r.recordedAt) }}</span>
          <span v-if="r.photos?.length">{{ r.photos.length }} 张照片</span>
          <span v-if="r.status !== 'normal'" class="record-status-tag" :class="`tag-${r.status}`">
            {{ r.status === 'issue_found' ? '异常' : '严重' }}
          </span>
        </div>
      </div>
    </div>

    <div v-if="store.lastSyncAt" class="last-sync">
      上次同步: {{ formatTime(store.lastSyncAt) }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, reactive } from 'vue'
import { useMobileInspectionStore } from '@/stores/mobileInspection'
import type { RecordStatus } from '@pipeline/shared'

const store = useMobileInspectionStore()

const form = reactive({
  checkpointName: '',
  notes: '',
  status: 'normal' as RecordStatus,
  position: null as { lng: number; lat: number; accuracy?: number; source: 'gps' | 'manual' } | null
})

const capturedPhotos = ref<{ id: string; file: File; url: string }[]>([])
const locating = ref(false)

onMounted(async () => {
  store.setupConnectivityListeners()
  await store.loadFromIndexedDB()
})

function getLocation() {
  if (!navigator.geolocation) return
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      form.position = {
        lng: pos.coords.longitude,
        lat: pos.coords.latitude,
        accuracy: pos.coords.accuracy,
        source: 'gps'
      }
      locating.value = false
    },
    () => { locating.value = false },
    { enableHighAccuracy: true, timeout: 15000 }
  )
}

function handlePhoto(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const id = crypto.randomUUID()
  const url = URL.createObjectURL(file)
  capturedPhotos.value.push({ id, file, url })
  input.value = ''
}

async function submitRecord() {
  const record = {
    id: crypto.randomUUID(),
    userId: '',
    checkpointName: form.checkpointName,
    checkpointIndex: store.records.length,
    position: form.position || undefined,
    notes: form.notes,
    status: form.status,
    recordedAt: new Date().toISOString(),
    syncStatus: 'pending' as const,
    deviceInfo: { userAgent: navigator.userAgent, platform: navigator.platform },
    photos: [] as { id: string; recordId: string; filename: string; mimeType: string; sizeBytes: number; syncStatus: 'pending' }[]
  }

  await store.addRecord(record)

  for (const photo of capturedPhotos.value) {
    await store.addPhoto(record.id, photo.file)
    URL.revokeObjectURL(photo.url)
  }

  form.checkpointName = ''
  form.notes = ''
  form.status = 'normal'
  form.position = null
  capturedPhotos.value = []
}

function syncLabel(s: string) {
  const map: Record<string, string> = { pending: '待同步', synced: '已同步', conflict: '冲突', failed: '失败' }
  return map[s] || s
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleString('zh-CN', { hour: '2-digit', minute: '2-digit', month: '2-digit', day: '2-digit' })
}
</script>

<style scoped>
.mobile-page { padding: 16px; max-width: 500px; margin: 0 auto; min-height: 100vh; background: #0f0f1a; }
.mobile-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
.mobile-header h1 { color: #fff; font-size: 18px; margin: 0; }

.sync-indicator { display: flex; align-items: center; gap: 6px; font-size: 12px; color: #888; padding: 4px 10px; border-radius: 20px; background: rgba(255,255,255,0.04); }
.sync-dot { width: 8px; height: 8px; border-radius: 50%; background: #F44336; }
.sync-indicator.online .sync-dot { background: #4CAF50; }
.sync-indicator.syncing .sync-dot { background: #FF9800; animation: pulse 1s infinite; }
@keyframes pulse { 0%,100% { opacity: 1; } 50% { opacity: 0.3; } }
.btn-sync { background: #4fc3f7; color: #000; border: none; padding: 2px 8px; border-radius: 3px; font-size: 11px; cursor: pointer; margin-left: 4px; }

.record-form { background: #1e1e2e; border-radius: 10px; padding: 16px; margin-bottom: 16px; }
.form-group { margin-bottom: 14px; }
.form-group label { display: block; color: #aaa; font-size: 12px; margin-bottom: 5px; }
.form-group input, .form-group textarea { width: 100%; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.12); border-radius: 6px; padding: 10px; color: #eee; font-size: 14px; box-sizing: border-box; }
.form-group textarea { resize: vertical; font-family: inherit; }

.position-row { display: flex; align-items: center; gap: 10px; }
.btn-gps { background: rgba(79,195,247,0.12); border: 1px solid #4fc3f7; color: #4fc3f7; padding: 8px 14px; border-radius: 6px; cursor: pointer; font-size: 13px; white-space: nowrap; }
.btn-gps:disabled { opacity: 0.5; cursor: not-allowed; }
.pos-text { color: #ccc; font-size: 12px; }
.pos-empty { color: #666; }

.photo-section { display: flex; align-items: flex-start; gap: 10px; flex-wrap: wrap; }
.photo-capture-btn { display: inline-flex; align-items: center; justify-content: center; width: 64px; height: 64px; border: 2px dashed rgba(79,195,247,0.4); border-radius: 8px; color: #4fc3f7; font-size: 13px; cursor: pointer; }
.photo-previews { display: flex; gap: 8px; flex-wrap: wrap; }
.photo-thumb { width: 64px; height: 64px; border-radius: 6px; overflow: hidden; }
.photo-thumb img { width: 100%; height: 100%; object-fit: cover; }

.status-radios { display: flex; gap: 8px; }
.radio-item { padding: 8px 16px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.12); color: #ccc; font-size: 13px; cursor: pointer; text-align: center; transition: all 0.2s; }
.radio-item.active { border-color: #4CAF50; color: #4CAF50; background: rgba(76,175,80,0.1); }
.radio-item.issue.active { border-color: #FF9800; color: #FF9800; background: rgba(255,152,0,0.1); }
.radio-item.critical.active { border-color: #F44336; color: #F44336; background: rgba(244,67,54,0.1); }

.btn-submit { width: 100%; padding: 12px; background: #4fc3f7; color: #000; border: none; border-radius: 8px; font-size: 15px; font-weight: 600; cursor: pointer; }
.btn-submit:active { transform: scale(0.98); }

.record-list { margin-top: 20px; }
.record-list h3 { color: #ccc; font-size: 14px; margin-bottom: 10px; }
.record-card { background: #1e1e2e; border-radius: 8px; padding: 12px; margin-bottom: 10px; border-left: 3px solid #4CAF50; }
.record-card.status-issue_found { border-left-color: #FF9800; }
.record-card.status-critical { border-left-color: #F44336; }
.record-header { display: flex; justify-content: space-between; align-items: center; }
.record-checkpoint { color: #eee; font-size: 14px; font-weight: 500; }
.record-sync { font-size: 11px; padding: 2px 6px; border-radius: 3px; }
.record-sync.sync-pending { background: rgba(255,152,0,0.15); color: #FF9800; }
.record-sync.sync-synced { background: rgba(76,175,80,0.15); color: #4CAF50; }
.record-sync.sync-failed { background: rgba(244,67,54,0.15); color: #F44336; }
.record-sync.sync-conflict { background: rgba(156,39,176,0.15); color: #9C27B0; }
.record-notes { color: #999; font-size: 12px; margin: 6px 0 0; }
.record-meta { display: flex; gap: 12px; margin-top: 6px; font-size: 11px; color: #666; }
.record-status-tag { padding: 1px 5px; border-radius: 3px; }
.tag-issue_found { background: rgba(255,152,0,0.15); color: #FF9800; }
.tag-critical { background: rgba(244,67,54,0.15); color: #F44336; }

.last-sync { text-align: center; color: #555; font-size: 11px; margin-top: 16px; }
</style>
