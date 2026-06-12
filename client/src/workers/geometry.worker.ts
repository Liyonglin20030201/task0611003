interface Point3D {
  x: number
  y: number
  z: number
}

interface PipelineWorkerInput {
  id: string
  pathPoints: Point3D[]
  diameter: number
  segments: number
}

interface PipelineWorkerOutput {
  id: string
  positions: Float32Array
  normals: Float32Array
  indices: Uint32Array
}

self.onmessage = (event: MessageEvent<PipelineWorkerInput[]>) => {
  const pipelines = event.data
  const results: PipelineWorkerOutput[] = []

  for (const pipeline of pipelines) {
    const { id, pathPoints, diameter, segments } = pipeline
    const radius = diameter / 2
    const radialSegments = 8
    const points = pathPoints.length
    const totalVertices = points * (radialSegments + 1)
    const totalIndices = (points - 1) * radialSegments * 6

    const positions = new Float32Array(totalVertices * 3)
    const normals = new Float32Array(totalVertices * 3)
    const indices = new Uint32Array(totalIndices)

    for (let i = 0; i < points; i++) {
      const current = pathPoints[i]
      const next = pathPoints[Math.min(i + 1, points - 1)]
      const prev = pathPoints[Math.max(i - 1, 0)]

      const dx = next.x - prev.x
      const dy = next.y - prev.y
      const dz = next.z - prev.z
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1

      const tangent = { x: dx / len, y: dy / len, z: dz / len }

      let up = { x: 0, y: 1, z: 0 }
      if (Math.abs(tangent.y) > 0.9) up = { x: 1, y: 0, z: 0 }

      const bx = tangent.y * up.z - tangent.z * up.y
      const by = tangent.z * up.x - tangent.x * up.z
      const bz = tangent.x * up.y - tangent.y * up.x
      const bLen = Math.sqrt(bx * bx + by * by + bz * bz) || 1
      const binormal = { x: bx / bLen, y: by / bLen, z: bz / bLen }

      const nx = binormal.y * tangent.z - binormal.z * tangent.y
      const ny = binormal.z * tangent.x - binormal.x * tangent.z
      const nz = binormal.x * tangent.y - binormal.y * tangent.x
      const normal = { x: nx, y: ny, z: nz }

      for (let j = 0; j <= radialSegments; j++) {
        const angle = (j / radialSegments) * Math.PI * 2
        const cos = Math.cos(angle)
        const sin = Math.sin(angle)

        const vertIdx = (i * (radialSegments + 1) + j) * 3

        positions[vertIdx] = current.x + radius * (cos * binormal.x + sin * normal.x)
        positions[vertIdx + 1] = current.y + radius * (cos * binormal.y + sin * normal.y)
        positions[vertIdx + 2] = current.z + radius * (cos * binormal.z + sin * normal.z)

        normals[vertIdx] = cos * binormal.x + sin * normal.x
        normals[vertIdx + 1] = cos * binormal.y + sin * normal.y
        normals[vertIdx + 2] = cos * binormal.z + sin * normal.z
      }
    }

    let idxOffset = 0
    for (let i = 0; i < points - 1; i++) {
      for (let j = 0; j < radialSegments; j++) {
        const a = i * (radialSegments + 1) + j
        const b = a + radialSegments + 1
        const c = a + 1
        const d = b + 1

        indices[idxOffset++] = a
        indices[idxOffset++] = b
        indices[idxOffset++] = c
        indices[idxOffset++] = c
        indices[idxOffset++] = b
        indices[idxOffset++] = d
      }
    }

    results.push({ id, positions, normals, indices })
  }

  self.postMessage(results, results.map(r => [r.positions.buffer, r.normals.buffer, r.indices.buffer]).flat())
}
