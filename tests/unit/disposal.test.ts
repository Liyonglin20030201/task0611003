import { describe, it, expect } from 'vitest'

describe('Disposal Suggestion Rule Matching', () => {
  interface RuleConditions {
    alertLevel?: string[]
    sensorType?: string[]
    pipelineType?: string[]
    recurrenceCountGte?: number
  }

  interface AlertContext {
    level: string
    sensorType: string
    pipelineType: string
    recurrenceCount: number
  }

  function matchesConditions(conditions: RuleConditions, context: AlertContext): boolean {
    if (conditions.alertLevel && !conditions.alertLevel.includes(context.level)) return false
    if (conditions.sensorType && !conditions.sensorType.includes(context.sensorType)) return false
    if (conditions.pipelineType && !conditions.pipelineType.includes(context.pipelineType)) return false
    if (conditions.recurrenceCountGte && context.recurrenceCount < conditions.recurrenceCountGte) return false
    return true
  }

  it('should match when all conditions are met', () => {
    const conditions: RuleConditions = {
      alertLevel: ['critical', 'emergency'],
      sensorType: ['gas_concentration'],
      pipelineType: ['gas']
    }
    const context: AlertContext = { level: 'critical', sensorType: 'gas_concentration', pipelineType: 'gas', recurrenceCount: 0 }
    expect(matchesConditions(conditions, context)).toBe(true)
  })

  it('should not match when alert level does not match', () => {
    const conditions: RuleConditions = { alertLevel: ['critical', 'emergency'] }
    const context: AlertContext = { level: 'warning', sensorType: 'pressure', pipelineType: 'water', recurrenceCount: 0 }
    expect(matchesConditions(conditions, context)).toBe(false)
  })

  it('should match when no conditions are specified (catch-all)', () => {
    const conditions: RuleConditions = {}
    const context: AlertContext = { level: 'info', sensorType: 'temperature', pipelineType: 'telecom', recurrenceCount: 0 }
    expect(matchesConditions(conditions, context)).toBe(true)
  })

  it('should not match when recurrence count is below threshold', () => {
    const conditions: RuleConditions = { recurrenceCountGte: 3 }
    const context: AlertContext = { level: 'warning', sensorType: 'pressure', pipelineType: 'water', recurrenceCount: 1 }
    expect(matchesConditions(conditions, context)).toBe(false)
  })

  it('should match when recurrence count meets threshold', () => {
    const conditions: RuleConditions = { recurrenceCountGte: 3 }
    const context: AlertContext = { level: 'warning', sensorType: 'pressure', pipelineType: 'water', recurrenceCount: 5 }
    expect(matchesConditions(conditions, context)).toBe(true)
  })
})

describe('Similarity Scoring', () => {
  function computeSimilarity(incident: { sensorType: string; pipelineId: string; alertType: string }, context: { sensorType: string; pipelineId: string; alertType: string }): number {
    let score = 0
    if (incident.sensorType === context.sensorType) score += 0.4
    if (incident.pipelineId === context.pipelineId) score += 0.35
    if (incident.alertType === context.alertType) score += 0.25
    return score
  }

  it('should return 1.0 for identical context', () => {
    const context = { sensorType: 'pressure', pipelineId: 'p1', alertType: 'warning' }
    expect(computeSimilarity(context, context)).toBe(1.0)
  })

  it('should return partial score for partial match', () => {
    const incident = { sensorType: 'pressure', pipelineId: 'p1', alertType: 'warning' }
    const context = { sensorType: 'pressure', pipelineId: 'p2', alertType: 'warning' }
    expect(computeSimilarity(incident, context)).toBeCloseTo(0.65)
  })

  it('should return 0 for no match', () => {
    const incident = { sensorType: 'pressure', pipelineId: 'p1', alertType: 'warning' }
    const context = { sensorType: 'flow', pipelineId: 'p2', alertType: 'critical' }
    expect(computeSimilarity(incident, context)).toBe(0)
  })
})
