export type SuggestionStatus = 'pending' | 'accepted' | 'rejected' | 'executed' | 'expired'
export type SuggestionPriority = 'critical' | 'high' | 'medium' | 'low'
export type ActionType = 'acknowledge' | 'dispatch_team' | 'isolate_section' | 'notify_supervisor' | 'escalate' | 'custom'

export interface RuleConditions {
  alertLevel?: string[]
  sensorType?: string[]
  pipelineType?: string[]
  readingThreshold?: { field: string; operator: 'gt' | 'lt' | 'eq'; value: number }
  recurrenceCountGte?: number
}

export interface RuleAction {
  type: ActionType
  label: string
  params: Record<string, unknown>
  order: number
}

export interface DisposalRule {
  id: string
  name: string
  description?: string
  conditions: RuleConditions
  actions: RuleAction[]
  priority: SuggestionPriority
  enabled: boolean
  createdBy?: string
  createdAt: string
  updatedAt: string
}

export interface RecommendedAction {
  type: ActionType
  label: string
  params: Record<string, unknown>
  order: number
  executed?: boolean
}

export interface SuggestionContext {
  sensorReadings?: Record<string, number>
  alertHistory?: { count: number; lastOccurred: string }
  affectedPipeline?: { id: string; name: string; type: string }
}

export interface HistoricalReference {
  incidentId: string
  similarity: number
  resolution: string
  responseTimeMinutes?: number
}

export interface DisposalSuggestion {
  id: string
  alertId: string
  emergencyId?: string
  ruleId?: string
  priority: SuggestionPriority
  title: string
  description?: string
  recommendedActions: RecommendedAction[]
  context: SuggestionContext
  historicalReferences: HistoricalReference[]
  status: SuggestionStatus
  acceptedBy?: string
  acceptedAt?: string
  executionResult?: Record<string, unknown>
  expiresAt?: string
  createdAt: string
  updatedAt: string
}

export interface DisposalSuggestionQuery {
  alertId?: string
  status?: SuggestionStatus
  priority?: SuggestionPriority
  page?: number
  pageSize?: number
}
