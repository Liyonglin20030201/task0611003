import { describe, it, expect } from 'vitest'

describe('Mobile Inspection Sync Logic', () => {
  interface SyncRecord {
    id: string
    userId: string
    syncStatus: 'pending' | 'synced' | 'conflict' | 'failed'
    recordedAt: string
  }

  function processSyncBatch(records: SyncRecord[], existingRecords: Map<string, SyncRecord>, requestUserId: string) {
    const synced: string[] = []
    const conflicts: { recordId: string; reason: string }[] = []
    const failed: { recordId: string; error: string }[] = []

    for (const record of records) {
      const existing = existingRecords.get(record.id)
      if (existing && existing.userId !== requestUserId) {
        conflicts.push({ recordId: record.id, reason: '记录归属其他用户' })
      } else {
        synced.push(record.id)
      }
    }

    return { synced, conflicts, failed }
  }

  it('should sync new records successfully', () => {
    const records: SyncRecord[] = [
      { id: 'r1', userId: 'u1', syncStatus: 'pending', recordedAt: '2026-01-01T10:00:00Z' },
      { id: 'r2', userId: 'u1', syncStatus: 'pending', recordedAt: '2026-01-01T10:05:00Z' }
    ]
    const existing = new Map<string, SyncRecord>()
    const result = processSyncBatch(records, existing, 'u1')

    expect(result.synced).toEqual(['r1', 'r2'])
    expect(result.conflicts).toHaveLength(0)
    expect(result.failed).toHaveLength(0)
  })

  it('should detect ownership conflicts', () => {
    const records: SyncRecord[] = [
      { id: 'r1', userId: 'u1', syncStatus: 'pending', recordedAt: '2026-01-01T10:00:00Z' }
    ]
    const existing = new Map<string, SyncRecord>([
      ['r1', { id: 'r1', userId: 'u2', syncStatus: 'synced', recordedAt: '2026-01-01T09:00:00Z' }]
    ])
    const result = processSyncBatch(records, existing, 'u1')

    expect(result.synced).toHaveLength(0)
    expect(result.conflicts).toHaveLength(1)
    expect(result.conflicts[0].reason).toContain('其他用户')
  })

  it('should allow updating own existing records', () => {
    const records: SyncRecord[] = [
      { id: 'r1', userId: 'u1', syncStatus: 'pending', recordedAt: '2026-01-01T10:00:00Z' }
    ]
    const existing = new Map<string, SyncRecord>([
      ['r1', { id: 'r1', userId: 'u1', syncStatus: 'synced', recordedAt: '2026-01-01T09:00:00Z' }]
    ])
    const result = processSyncBatch(records, existing, 'u1')

    expect(result.synced).toEqual(['r1'])
    expect(result.conflicts).toHaveLength(0)
  })

  it('should handle empty batch', () => {
    const result = processSyncBatch([], new Map(), 'u1')
    expect(result.synced).toHaveLength(0)
    expect(result.conflicts).toHaveLength(0)
    expect(result.failed).toHaveLength(0)
  })
})

describe('Offline Queue Management', () => {
  it('should calculate pending count correctly', () => {
    const records = [
      { syncStatus: 'pending' },
      { syncStatus: 'synced' },
      { syncStatus: 'pending' },
      { syncStatus: 'failed' }
    ]
    const pendingCount = records.filter(r => r.syncStatus === 'pending').length
    expect(pendingCount).toBe(2)
  })

  it('should generate unique client IDs', () => {
    const ids = new Set<string>()
    for (let i = 0; i < 100; i++) {
      ids.add(crypto.randomUUID())
    }
    expect(ids.size).toBe(100)
  })
})
