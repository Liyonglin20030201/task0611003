import { describe, it, expect } from 'vitest'
import request from 'supertest'
import express from 'express'
import { pipelineRouter } from '../../server/src/routes/pipelines'
import { authenticate } from '../../server/src/middleware/auth'

const app = express()
app.use(express.json())
app.use('/api/pipelines', authenticate, pipelineRouter)

describe('Pipeline API Integration', () => {
  it('should require authentication', async () => {
    const res = await request(app).get('/api/pipelines')
    expect(res.status).toBe(401)
  })

  it('should reject requests without proper token', async () => {
    const res = await request(app)
      .get('/api/pipelines')
      .set('Authorization', 'Bearer invalid')
    expect(res.status).toBe(401)
  })
})
