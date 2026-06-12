import { describe, it, expect } from 'vitest'
import { wgs84ToLocal, localToWgs84, distance3D, pathLength } from '../src/utils/crs-transform'

const config = { originLng: 116.4, originLat: 39.9, originAlt: 50 }

describe('CRS Transform', () => {
  it('should convert WGS84 to local coordinates', () => {
    const result = wgs84ToLocal(116.401, 39.901, 52, config)
    expect(result.x).toBeCloseTo(85.39, 0)
    expect(result.y).toBeCloseTo(2, 5)
    expect(result.z).toBeCloseTo(-111.19, 0)
  })

  it('should round-trip WGS84 -> local -> WGS84', () => {
    const local = wgs84ToLocal(116.45, 39.95, 60, config)
    const wgs84 = localToWgs84(local, config)
    expect(wgs84.lng).toBeCloseTo(116.45, 4)
    expect(wgs84.lat).toBeCloseTo(39.95, 4)
    expect(wgs84.alt).toBeCloseTo(60, 4)
  })

  it('should calculate 3D distance correctly', () => {
    const a = { x: 0, y: 0, z: 0 }
    const b = { x: 3, y: 4, z: 0 }
    expect(distance3D(a, b)).toBeCloseTo(5, 5)
  })

  it('should calculate path length', () => {
    const points = [
      { x: 0, y: 0, z: 0 },
      { x: 3, y: 4, z: 0 },
      { x: 6, y: 4, z: 0 }
    ]
    expect(pathLength(points)).toBeCloseTo(8, 5)
  })

  it('should return 0 for single point path', () => {
    expect(pathLength([{ x: 1, y: 2, z: 3 }])).toBe(0)
  })
})
