export type SyncStatus = 'pending' | 'synced' | 'conflict' | 'failed'
export type PositionSource = 'gps' | 'manual'
export type RecordStatus = 'normal' | 'issue_found' | 'critical'

export interface GeoPosition {
  lng: number
  lat: number
  accuracy?: number
  source: PositionSource
}

export interface MobileInspectionRecord {
  id: string
  inspectionId?: string
  userId: string
  checkpointIndex?: number
  checkpointName?: string
  position?: GeoPosition
  position3d?: { x: number; y: number; z: number }
  notes?: string
  status: RecordStatus
  recordedAt: string
  syncedAt?: string
  syncStatus: SyncStatus
  deviceInfo?: { userAgent: string; platform: string }
  photos?: MobileInspectionPhoto[]
}

export interface MobileInspectionPhoto {
  id: string
  recordId: string
  filename: string
  mimeType: string
  sizeBytes?: number
  storagePath?: string
  caption?: string
  takenAt?: string
  syncStatus: SyncStatus
}

export interface SyncBatchRequest {
  records: MobileInspectionRecord[]
}

export interface SyncBatchResponse {
  synced: string[]
  conflicts: { recordId: string; reason: string }[]
  failed: { recordId: string; error: string }[]
}

export interface MobileInspectionQuery {
  inspectionId?: string
  userId?: string
  startDate?: string
  endDate?: string
  page?: number
  pageSize?: number
}
