import { ref, watch } from 'vue'
import { defineStore } from 'pinia'
import axios from 'axios'
import type { MobileInspectionRecord, MobileInspectionPhoto, SyncBatchResponse } from '@pipeline/shared'

const IDB_STORE_RECORDS = 'mobile_records'
const IDB_STORE_PHOTOS = 'mobile_photos'
const IDB_DB_NAME = 'pipeline_mobile_inspection'

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_DB_NAME, 1)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(IDB_STORE_RECORDS)) db.createObjectStore(IDB_STORE_RECORDS, { keyPath: 'id' })
      if (!db.objectStoreNames.contains(IDB_STORE_PHOTOS)) db.createObjectStore(IDB_STORE_PHOTOS, { keyPath: 'id' })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly')
    const store = tx.objectStore(storeName)
    const req = store.getAll()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function idbPut(storeName: string, value: unknown) {
  const db = await openDB()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    const store = tx.objectStore(storeName)
    store.put(value)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

async function idbDelete(storeName: string, key: string) {
  const db = await openDB()
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    const store = tx.objectStore(storeName)
    store.delete(key)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export const useMobileInspectionStore = defineStore('mobileInspection', () => {
  const records = ref<MobileInspectionRecord[]>([])
  const photoQueue = ref<{ id: string; recordId: string; blob: Blob; filename: string; mimeType: string }[]>([])
  const online = ref(navigator.onLine)
  const syncing = ref(false)
  const lastSyncAt = ref<string | null>(null)
  const pendingCount = ref(0)

  function setupConnectivityListeners() {
    window.addEventListener('online', () => {
      online.value = true
      syncAll()
    })
    window.addEventListener('offline', () => { online.value = false })
  }

  async function loadFromIndexedDB() {
    try {
      const stored = await idbGetAll<MobileInspectionRecord>(IDB_STORE_RECORDS)
      records.value = stored.sort((a, b) => new Date(b.recordedAt).getTime() - new Date(a.recordedAt).getTime())
      pendingCount.value = stored.filter(r => r.syncStatus === 'pending').length

      const photos = await idbGetAll<{ id: string; recordId: string; blob: Blob; filename: string; mimeType: string }>(IDB_STORE_PHOTOS)
      photoQueue.value = photos
    } catch {
      // IndexedDB not available
    }
  }

  async function addRecord(record: MobileInspectionRecord) {
    record.syncStatus = 'pending'
    records.value.unshift(record)
    pendingCount.value++
    await idbPut(IDB_STORE_RECORDS, record)

    if (online.value) syncAll()
  }

  async function addPhoto(recordId: string, file: File) {
    const id = crypto.randomUUID()
    const entry = { id, recordId, blob: file, filename: file.name, mimeType: file.type }
    photoQueue.value.push(entry)
    await idbPut(IDB_STORE_PHOTOS, entry)

    const record = records.value.find(r => r.id === recordId)
    if (record) {
      if (!record.photos) record.photos = []
      record.photos.push({
        id,
        recordId,
        filename: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        syncStatus: 'pending'
      })
    }

    return id
  }

  async function syncAll() {
    if (syncing.value || !online.value) return
    syncing.value = true

    try {
      const pendingRecords = records.value.filter(r => r.syncStatus === 'pending')
      if (pendingRecords.length > 0) {
        const { data } = await axios.post<SyncBatchResponse>('/api/mobile-inspections/sync', { records: pendingRecords })

        for (const id of data.synced) {
          const record = records.value.find(r => r.id === id)
          if (record) {
            record.syncStatus = 'synced'
            record.syncedAt = new Date().toISOString()
            await idbPut(IDB_STORE_RECORDS, record)
          }
        }

        for (const { recordId } of data.conflicts) {
          const record = records.value.find(r => r.id === recordId)
          if (record) record.syncStatus = 'conflict'
        }

        for (const { recordId } of data.failed) {
          const record = records.value.find(r => r.id === recordId)
          if (record) record.syncStatus = 'failed'
        }
      }

      if (photoQueue.value.length > 0) {
        const formData = new FormData()
        const metadata: { photoId: string; recordId: string; filename: string; mimeType: string }[] = []

        for (const photo of photoQueue.value) {
          formData.append('photos', photo.blob, photo.filename)
          metadata.push({ photoId: photo.id, recordId: photo.recordId, filename: photo.filename, mimeType: photo.mimeType })
        }
        formData.append('metadata', JSON.stringify(metadata))

        await axios.post('/api/mobile-inspections/photos/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        })

        for (const photo of photoQueue.value) {
          await idbDelete(IDB_STORE_PHOTOS, photo.id)
        }
        photoQueue.value = []
      }

      lastSyncAt.value = new Date().toISOString()
      pendingCount.value = records.value.filter(r => r.syncStatus === 'pending').length
    } catch {
      // Will retry on next online event
    } finally {
      syncing.value = false
    }
  }

  async function clearSynced() {
    const syncedIds = records.value.filter(r => r.syncStatus === 'synced').map(r => r.id)
    for (const id of syncedIds) {
      await idbDelete(IDB_STORE_RECORDS, id)
    }
    records.value = records.value.filter(r => r.syncStatus !== 'synced')
  }

  watch(online, (isOnline) => {
    if (isOnline && pendingCount.value > 0) syncAll()
  })

  return {
    records, photoQueue, online, syncing, lastSyncAt, pendingCount,
    setupConnectivityListeners, loadFromIndexedDB, addRecord, addPhoto,
    syncAll, clearSynced
  }
})
