import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Request, Response, NextFunction } from 'express'
import { authenticate } from '../../server/src/middleware/auth'
import jwt from 'jsonwebtoken'

vi.mock('jsonwebtoken')

describe('Auth Middleware', () => {
  let req: Partial<Request>
  let res: Partial<Response>
  let next: NextFunction

  beforeEach(() => {
    req = { headers: {} }
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis()
    }
    next = vi.fn()
  })

  it('should return 401 if no Authorization header', () => {
    authenticate(req as Request, res as Response, next)
    expect(res.status).toHaveBeenCalledWith(401)
    expect(res.json).toHaveBeenCalledWith({ error: '未提供认证令牌' })
  })

  it('should return 401 if token is invalid', () => {
    req.headers = { authorization: 'Bearer invalid-token' }
    vi.mocked(jwt.verify).mockImplementation(() => { throw new Error('invalid') })
    authenticate(req as Request, res as Response, next)
    expect(res.status).toHaveBeenCalledWith(401)
  })

  it('should set req.user and call next on valid token', () => {
    const payload = { userId: '123', username: 'test', roles: ['admin'], permissions: ['pipeline:read'] }
    req.headers = { authorization: 'Bearer valid-token' }
    vi.mocked(jwt.verify).mockReturnValue(payload as any)
    authenticate(req as Request, res as Response, next)
    expect(req.user).toEqual(payload)
    expect(next).toHaveBeenCalled()
  })
})
