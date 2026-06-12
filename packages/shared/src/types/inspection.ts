import type { Point3D } from './pipeline'

export type InspectionStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled'

export interface Inspection {
  id: string
  title: string
  inspectorId?: string
  status: InspectionStatus
  plannedStart?: string
  plannedEnd?: string
  actualStart?: string
  actualEnd?: string
  notes?: string
  createdBy?: string
  createdAt: string
}

export interface InspectionRoute {
  id: string
  inspectionId: string
  waypoints: (Point3D & { order: number })[]
  pipelineIds?: string[]
  totalDistanceM?: number
  estimatedDurationMin?: number
}

export interface InspectionTrack {
  id: number
  inspectionId: string
  position: Point3D
  timestamp: string
  speed?: number
  heading?: number
}
