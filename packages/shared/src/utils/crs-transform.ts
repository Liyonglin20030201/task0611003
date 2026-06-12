import type { Point3D } from '../types/pipeline'

export interface CRSConfig {
  originLng: number
  originLat: number
  originAlt: number
}

const DEG_TO_RAD = Math.PI / 180
const EARTH_RADIUS = 6378137

export function wgs84ToLocal(lng: number, lat: number, alt: number, config: CRSConfig): Point3D {
  const dLng = (lng - config.originLng) * DEG_TO_RAD
  const dLat = (lat - config.originLat) * DEG_TO_RAD
  const cosLat = Math.cos(config.originLat * DEG_TO_RAD)

  return {
    x: dLng * EARTH_RADIUS * cosLat,
    y: alt - config.originAlt,
    z: -dLat * EARTH_RADIUS
  }
}

export function localToWgs84(point: Point3D, config: CRSConfig): { lng: number; lat: number; alt: number } {
  const cosLat = Math.cos(config.originLat * DEG_TO_RAD)

  return {
    lng: config.originLng + (point.x / (EARTH_RADIUS * cosLat)) / DEG_TO_RAD,
    lat: config.originLat - (point.z / EARTH_RADIUS) / DEG_TO_RAD,
    alt: point.y + config.originAlt
  }
}

export function distance3D(a: Point3D, b: Point3D): number {
  const dx = a.x - b.x
  const dy = a.y - b.y
  const dz = a.z - b.z
  return Math.sqrt(dx * dx + dy * dy + dz * dz)
}

export function pathLength(points: Point3D[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) {
    total += distance3D(points[i - 1], points[i])
  }
  return total
}
