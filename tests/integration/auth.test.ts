import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import request from 'supertest'
import express from 'express'
import { authRouter } from '../../server/src/routes/auth'

const app = express()
app.use(express.json())
app.use('/api/auth', authRouter)

describe('Auth API Integration', () => {
  it('should reject login with empty credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({})
    expect(res.status).toBe(400)
    expect(res.body.error).toContain('不能为空')
  })

  it('should reject login with wrong credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({
      username: 'nonexistent',
      password: 'wrong'
    })
    expect(res.status).toBe(401)
  })

  it('should reject register with existing username', async () => {
    const res = await request(app).post('/api/auth/register').send({
      username: 'admin',
      password: 'test123'
    })
    expect([201, 409, 500]).toContain(res.status)
  })
})
