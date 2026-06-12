import { describe, it, expect } from 'vitest'
import { generateDedupKey, shouldDeduplicate } from '../../packages/shared/src/utils/dedup'

describe('Alert Deduplication', () => {
  const config = { windowMs: 300000, spatialThreshold: 5 }

  it('should generate consistent dedup keys within same time window', () => {
    const t1 = 1700000000000
    const t2 = t1 + 60000 // 1 minute later, same 5-min window
    const key1 = generateDedupKey('sensor-1', 'warning', t1, config)
    const key2 = generateDedupKey('sensor-1', 'warning', t2, config)
    expect(key1).toBe(key2)
  })

  it('should generate different keys for different time windows', () => {
    const t1 = 1700000000000
    const t2 = t1 + 400000 // 6.6 minutes later, different window
    const key1 = generateDedupKey('sensor-1', 'warning', t1, config)
    const key2 = generateDedupKey('sensor-1', 'warning', t2, config)
    expect(key1).not.toBe(key2)
  })

  it('should generate different keys for different sensors', () => {
    const t = 1700000000000
    const key1 = generateDedupKey('sensor-1', 'warning', t, config)
    const key2 = generateDedupKey('sensor-2', 'warning', t, config)
    expect(key1).not.toBe(key2)
  })

  it('should detect duplicates within window', () => {
    const t1 = 1700000000000
    const t2 = t1 + 100000
    const key = generateDedupKey('sensor-1', 'warning', t1, config)
    expect(shouldDeduplicate(key, key, t1, t2, config)).toBe(true)
  })

  it('should not deduplicate after window expires', () => {
    const t1 = 1700000000000
    const t2 = t1 + 400000
    const key = generateDedupKey('sensor-1', 'warning', t1, config)
    expect(shouldDeduplicate(key, key, t1, t2, config)).toBe(false)
  })

  it('should not deduplicate different keys', () => {
    const t1 = 1700000000000
    const key1 = generateDedupKey('sensor-1', 'warning', t1, config)
    const key2 = generateDedupKey('sensor-2', 'warning', t1, config)
    expect(shouldDeduplicate(key1, key2, t1, t1 + 1000, config)).toBe(false)
  })
})
