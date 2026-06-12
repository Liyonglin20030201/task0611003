export interface DedupConfig {
  windowMs: number
  spatialThreshold: number
}

const DEFAULT_CONFIG: DedupConfig = {
  windowMs: 300000,
  spatialThreshold: 5
}

function simpleHash(str: string): string {
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i)
    hash = ((hash << 5) - hash) + char
    hash = hash & hash
  }
  return Math.abs(hash).toString(16).padStart(8, '0').substring(0, 16)
}

export function generateDedupKey(
  sensorId: string,
  alertType: string,
  timestamp: number,
  config: DedupConfig = DEFAULT_CONFIG
): string {
  const timeWindow = Math.floor(timestamp / config.windowMs)
  const raw = `${sensorId}:${alertType}:${timeWindow}`
  return simpleHash(raw)
}

export function shouldDeduplicate(
  existingKey: string,
  newKey: string,
  existingTime: number,
  newTime: number,
  config: DedupConfig = DEFAULT_CONFIG
): boolean {
  if (existingKey !== newKey) return false
  return (newTime - existingTime) < config.windowMs
}
