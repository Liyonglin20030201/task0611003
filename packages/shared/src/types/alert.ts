import type { Point3D } from './pipeline'

export type AlertLevel = 'info' | 'warning' | 'critical' | 'emergency'
export type AlertStatus = 'active' | 'acknowledged' | 'resolved' | 'suppressed'

export interface Alert {
  id: string
  ruleId?: string
  sensorId?: string
  pipelineId?: string
  level: AlertLevel
  status: AlertStatus
  title: string
  description?: string
  position?: Point3D
  dedupKey: string
  value?: number
  acknowledgedBy?: string
  acknowledgedAt?: string
  resolvedAt?: string
  createdAt: string
}

export interface AlertRule {
  id: string
  name: string
  sensorType?: string
  pipelineType?: string
  conditionExpr: string
  level: AlertLevel
  dedupWindowSec: number
  cooldownSec: number
  enabled: boolean
}

export interface AlertQuery {
  status?: AlertStatus
  level?: AlertLevel
  sensorId?: string
  pipelineId?: string
  startTime?: string
  endTime?: string
  page?: number
  pageSize?: number
}
