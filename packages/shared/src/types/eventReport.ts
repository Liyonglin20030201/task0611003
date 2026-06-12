export type ReportStatus = 'draft' | 'review' | 'final' | 'archived'

export interface TimelineEntry {
  timestamp: string
  type: 'alert_triggered' | 'acknowledged' | 'personnel_dispatched' | 'action_taken' | 'escalated' | 'resolved' | 'custom'
  description: string
  actorName?: string
  data?: Record<string, unknown>
}

export interface AffectedPipeline {
  pipelineId: string
  name: string
  section?: string
}

export interface AffectedSensor {
  sensorId: string
  name: string
  type: string
  readings?: { timestamp: string; value: number }[]
}

export interface PersonnelEntry {
  userId?: string
  name: string
  role: string
  actions: string[]
  responseTimeMin?: number
}

export interface ReportMetrics {
  totalResponseTimeMin?: number
  detectionToAckMin?: number
  ackToDispatchMin?: number
  dispatchToArrivalMin?: number
  arrivalToResolutionMin?: number
  totalDurationMin?: number
  alertCount?: number
  personnelCount?: number
}

export interface EventReport {
  id: string
  title: string
  emergencyId?: string
  status: ReportStatus
  summary?: string
  timeline: TimelineEntry[]
  affectedPipelines: AffectedPipeline[]
  affectedSensors: AffectedSensor[]
  personnelInvolved: PersonnelEntry[]
  metrics: ReportMetrics
  rootCause?: string
  recommendations?: string
  lessonsLearned?: string
  createdBy: string
  reviewedBy?: string
  finalizedAt?: string
  createdAt: string
  updatedAt: string
}

export interface CreateReportRequest {
  title: string
  emergencyId?: string
  summary?: string
}

export interface UpdateReportRequest {
  title?: string
  summary?: string
  timeline?: TimelineEntry[]
  affectedPipelines?: AffectedPipeline[]
  affectedSensors?: AffectedSensor[]
  personnelInvolved?: PersonnelEntry[]
  rootCause?: string
  recommendations?: string
  lessonsLearned?: string
}

export interface GenerateReportRequest {
  emergencyId: string
  includeAlertDetails?: boolean
  includeSensorReadings?: boolean
}
