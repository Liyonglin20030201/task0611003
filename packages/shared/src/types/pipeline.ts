export type PipelineType = 'water' | 'gas' | 'sewage' | 'drainage' | 'telecom'
export type PipelineStatus = 'normal' | 'warning' | 'danger' | 'maintenance' | 'abandoned'

export interface Point3D {
  x: number
  y: number
  z: number
}

export interface Pipeline {
  id: string
  layerId: string
  name?: string
  material?: string
  diameter: number
  depth?: number
  status: PipelineStatus
  pathPoints: Point3D[]
  lengthM?: number
  installDate?: string
  metadata?: Record<string, unknown>
  createdAt: string
}

export interface PipelineLayer {
  id: string
  name: string
  type: PipelineType
  color: string
  visible: boolean
  zOrder: number
  description?: string
}

export interface PipelineQuery {
  type?: PipelineType
  status?: PipelineStatus
  bbox?: { minX: number; minY: number; maxX: number; maxY: number }
  page?: number
  pageSize?: number
}
