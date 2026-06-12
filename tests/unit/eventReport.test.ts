import { describe, it, expect } from 'vitest'

describe('Event Report Generation', () => {
  interface EmergencyEvent {
    event_type: string
    created_at: string
    description: string
  }

  interface TimelineEntry {
    timestamp: string
    type: string
    description: string
  }

  function buildTimeline(events: EmergencyEvent[]): TimelineEntry[] {
    const typeMap: Record<string, string> = {
      declared: 'alert_triggered',
      escalated: 'escalated',
      personnel_dispatched: 'personnel_dispatched',
      resolved: 'resolved',
      alert_linked: 'action_taken',
      closed: 'action_taken'
    }

    return events.map(ev => ({
      timestamp: ev.created_at,
      type: typeMap[ev.event_type] || 'custom',
      description: ev.description
    }))
  }

  it('should map event types correctly', () => {
    const events: EmergencyEvent[] = [
      { event_type: 'declared', created_at: '2026-01-01T10:00:00Z', description: '应急宣布' },
      { event_type: 'personnel_dispatched', created_at: '2026-01-01T10:05:00Z', description: '张工已派遣' },
      { event_type: 'resolved', created_at: '2026-01-01T11:00:00Z', description: '问题已解决' }
    ]

    const timeline = buildTimeline(events)
    expect(timeline[0].type).toBe('alert_triggered')
    expect(timeline[1].type).toBe('personnel_dispatched')
    expect(timeline[2].type).toBe('resolved')
  })

  it('should handle unknown event types as custom', () => {
    const events: EmergencyEvent[] = [
      { event_type: 'unknown_type', created_at: '2026-01-01T10:00:00Z', description: 'custom event' }
    ]
    const timeline = buildTimeline(events)
    expect(timeline[0].type).toBe('custom')
  })
})

describe('Report Metrics Calculation', () => {
  function calculateMetrics(params: {
    declaredAt: string
    resolvedAt?: string
    firstAcknowledgedAt?: string
    firstDispatchedAt?: string
    firstArrivedAt?: string
    alertCount: number
    personnelCount: number
  }) {
    const declaredTs = new Date(params.declaredAt).getTime()
    const resolvedTs = params.resolvedAt ? new Date(params.resolvedAt).getTime() : undefined

    return {
      totalDurationMin: resolvedTs ? Math.round((resolvedTs - declaredTs) / 60000) : undefined,
      detectionToAckMin: params.firstAcknowledgedAt
        ? Math.round((new Date(params.firstAcknowledgedAt).getTime() - declaredTs) / 60000)
        : undefined,
      ackToDispatchMin: params.firstDispatchedAt && params.firstAcknowledgedAt
        ? Math.round((new Date(params.firstDispatchedAt).getTime() - new Date(params.firstAcknowledgedAt).getTime()) / 60000)
        : undefined,
      dispatchToArrivalMin: params.firstArrivedAt && params.firstDispatchedAt
        ? Math.round((new Date(params.firstArrivedAt).getTime() - new Date(params.firstDispatchedAt).getTime()) / 60000)
        : undefined,
      alertCount: params.alertCount,
      personnelCount: params.personnelCount
    }
  }

  it('should calculate total duration correctly', () => {
    const metrics = calculateMetrics({
      declaredAt: '2026-01-01T10:00:00Z',
      resolvedAt: '2026-01-01T11:30:00Z',
      alertCount: 3,
      personnelCount: 2
    })
    expect(metrics.totalDurationMin).toBe(90)
  })

  it('should calculate detection-to-ack time', () => {
    const metrics = calculateMetrics({
      declaredAt: '2026-01-01T10:00:00Z',
      firstAcknowledgedAt: '2026-01-01T10:05:00Z',
      alertCount: 1,
      personnelCount: 0
    })
    expect(metrics.detectionToAckMin).toBe(5)
  })

  it('should handle missing resolved time', () => {
    const metrics = calculateMetrics({
      declaredAt: '2026-01-01T10:00:00Z',
      alertCount: 1,
      personnelCount: 0
    })
    expect(metrics.totalDurationMin).toBeUndefined()
  })

  it('should calculate all phases of response', () => {
    const metrics = calculateMetrics({
      declaredAt: '2026-01-01T10:00:00Z',
      firstAcknowledgedAt: '2026-01-01T10:02:00Z',
      firstDispatchedAt: '2026-01-01T10:05:00Z',
      firstArrivedAt: '2026-01-01T10:20:00Z',
      resolvedAt: '2026-01-01T11:00:00Z',
      alertCount: 5,
      personnelCount: 3
    })
    expect(metrics.detectionToAckMin).toBe(2)
    expect(metrics.ackToDispatchMin).toBe(3)
    expect(metrics.dispatchToArrivalMin).toBe(15)
    expect(metrics.totalDurationMin).toBe(60)
    expect(metrics.alertCount).toBe(5)
    expect(metrics.personnelCount).toBe(3)
  })
})

describe('Report Status Transitions', () => {
  const validTransitions: Record<string, string[]> = {
    draft: ['review'],
    review: ['final', 'draft'],
    final: ['archived'],
    archived: []
  }

  it('should allow draft to review', () => {
    expect(validTransitions['draft']).toContain('review')
  })

  it('should allow review to final', () => {
    expect(validTransitions['review']).toContain('final')
  })

  it('should not allow direct draft to final', () => {
    expect(validTransitions['draft']).not.toContain('final')
  })

  it('should not allow any transition from archived', () => {
    expect(validTransitions['archived']).toHaveLength(0)
  })
})
