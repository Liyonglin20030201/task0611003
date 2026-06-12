import type { Point3D } from './pipeline'

export type SensorType = 'pressure' | 'flow' | 'temperature' | 'gas_concentration' | 'vibration' | 'level'
export type SensorStatus = 'online' | 'offline' | 'fault'

export interface Sensor {
  id: string
  pipelineId?: string
  name: string
  type: SensorType
  position: Point3D
  unit?: string
  thresholdMin?: number
  thresholdMax?: number
  status: SensorStatus
  installedAt?: string
  metadata?: Record<string, unknown>
}

export interface SensorReading {
  id: number
  sensorId: string
  value: number
  timestamp: string
  quality: 'good' | 'bad' | 'uncertain'
}

export interface ReadingQuery {
  sensorId: string
  startTime?: string
  endTime?: string
  limit?: number
}
