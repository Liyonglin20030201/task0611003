export type ImportStatus = 'uploading' | 'validating' | 'processing' | 'completed' | 'failed'

export interface ImportTask {
  id: string
  filename: string
  fileType: string
  fileSize?: number
  status: ImportStatus
  totalRecords?: number
  processedRecords: number
  errorRecords: number
  errors: ImportError[]
  uploadedBy?: string
  startedAt?: string
  completedAt?: string
  createdAt: string
}

export interface ImportError {
  row: number
  field?: string
  message: string
}

export interface Snapshot {
  id: string
  timestamp: string
  type: 'full' | 'incremental'
  stateData: Record<string, unknown>
  pipelineStats?: Record<string, unknown>
  alertSummary?: Record<string, unknown>
}

export interface PerformanceLog {
  id: number
  type: string
  endpoint?: string
  method?: string
  durationMs: number
  statusCode?: number
  userId?: string
  metadata?: Record<string, unknown>
  createdAt: string
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}
