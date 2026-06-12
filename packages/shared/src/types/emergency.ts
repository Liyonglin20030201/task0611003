import type { Point3D } from './pipeline'

export type EmergencySeverity = 'level1' | 'level2' | 'level3' | 'level4'
export type EmergencyStatus = 'declared' | 'escalated' | 'resolving' | 'resolved' | 'closed'
export type PersonnelStatus = 'dispatched' | 'en_route' | 'on_site' | 'completed'

export interface EmergencyLocation extends Point3D {
  lng?: number
  lat?: number
}

export interface Emergency {
  id: string
  title: string
  description?: string
  severity: EmergencySeverity
  status: EmergencyStatus
  pipelineId?: string
  location?: EmergencyLocation
  affectedRadius: number
  declaredBy: string
  declaredAt: string
  escalatedAt?: string
  resolvedAt?: string
  closedAt?: string
  resolutionNotes?: string
  metadata: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface EmergencyPersonnel {
  id: string
  emergencyId: string
  userId?: string
  name: string
  role?: string
  position?: EmergencyLocation
  status: PersonnelStatus
  dispatchedAt: string
  arrivedAt?: string
}

export interface EmergencyEvent {
  id: string
  emergencyId: string
  eventType: string
  description?: string
  actorId?: string
  data: Record<string, unknown>
  createdAt: string
}

export interface DeclareEmergencyRequest {
  title: string
  description?: string
  severity: EmergencySeverity
  pipelineId?: string
  location?: EmergencyLocation
  affectedRadius?: number
  linkedAlertIds?: string[]
}

export interface EscalateEmergencyRequest {
  severity: EmergencySeverity
  reason: string
}

export interface DispatchPersonnelRequest {
  userId?: string
  name: string
  role?: string
}

export interface ResolveEmergencyRequest {
  resolutionNotes: string
}
