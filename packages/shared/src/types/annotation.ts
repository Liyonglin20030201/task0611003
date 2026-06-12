import type { Point3D } from './pipeline'

export type AnnotationType = 'marker' | 'text' | 'polygon' | 'measurement' | 'photo'

export interface Annotation {
  id: string
  type: AnnotationType
  title?: string
  content?: string
  position: Point3D
  style?: Record<string, unknown>
  pipelineId?: string
  authorId: string
  version: number
  lockOwner?: string
  lockExpires?: string
  visible: boolean
  createdAt: string
  updatedAt: string
}

export interface AnnotationVersion {
  id: string
  annotationId: string
  version: number
  content?: string
  position?: Point3D
  style?: Record<string, unknown>
  editedBy?: string
  createdAt: string
}

export interface AnnotationLockRequest {
  annotationId: string
  userId: string
  durationSec?: number
}
