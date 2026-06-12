import type { PipelineType } from '../types/pipeline'

export const PIPELINE_TYPES: Record<PipelineType, { label: string; color: string }> = {
  water: { label: '供水', color: '#2196F3' },
  gas: { label: '燃气', color: '#FFC107' },
  sewage: { label: '排污', color: '#795548' },
  drainage: { label: '排水', color: '#4CAF50' },
  telecom: { label: '通信', color: '#9C27B0' }
}

export const ALERT_LEVELS = {
  info: { label: '信息', color: '#2196F3', priority: 0 },
  warning: { label: '警告', color: '#FF9800', priority: 1 },
  critical: { label: '严重', color: '#F44336', priority: 2 },
  emergency: { label: '紧急', color: '#9C27B0', priority: 3 }
} as const

export const SENSOR_TYPES = {
  pressure: { label: '压力', unit: 'MPa', icon: 'gauge' },
  flow: { label: '流量', unit: 'm³/h', icon: 'water' },
  temperature: { label: '温度', unit: '°C', icon: 'thermometer' },
  gas_concentration: { label: '气体浓度', unit: 'ppm', icon: 'cloud' },
  vibration: { label: '振动', unit: 'mm/s', icon: 'activity' },
  level: { label: '液位', unit: 'm', icon: 'layers' }
} as const

export const PERMISSIONS = {
  PIPELINE_READ: 'pipeline:read',
  PIPELINE_WRITE: 'pipeline:write',
  SENSOR_READ: 'sensor:read',
  ALERT_READ: 'alert:read',
  ALERT_ACK: 'alert:acknowledge',
  INSPECTION_READ: 'inspection:read',
  INSPECTION_WRITE: 'inspection:write',
  ANNOTATION_READ: 'annotation:read',
  ANNOTATION_WRITE: 'annotation:write',
  IMPORT_EXECUTE: 'import:execute',
  EXPORT_EXECUTE: 'export:execute',
  USER_MANAGE: 'user:manage',
  EMERGENCY_READ: 'emergency:read',
  EMERGENCY_WRITE: 'emergency:write',
  DISPOSAL_READ: 'disposal:read',
  DISPOSAL_WRITE: 'disposal:write',
  MOBILE_INSPECTION_READ: 'mobile_inspection:read',
  MOBILE_INSPECTION_WRITE: 'mobile_inspection:write',
  EVENT_REPORT_READ: 'event_report:read',
  EVENT_REPORT_WRITE: 'event_report:write'
} as const

export const EMERGENCY_SEVERITIES = {
  level1: { label: 'I级(特大)', color: '#D32F2F' },
  level2: { label: 'II级(重大)', color: '#F44336' },
  level3: { label: 'III级(较大)', color: '#FF9800' },
  level4: { label: 'IV级(一般)', color: '#FFC107' }
} as const

export const PERSONNEL_STATUSES = {
  dispatched: { label: '已派遣', color: '#FF9800' },
  en_route: { label: '途中', color: '#2196F3' },
  on_site: { label: '到达现场', color: '#4CAF50' },
  completed: { label: '完成', color: '#9E9E9E' }
} as const
