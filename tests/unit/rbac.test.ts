import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Request, Response, NextFunction } from 'express'
import { requirePermission, requireRole } from '../../server/src/middleware/rbac'

describe('RBAC Middleware', () => {
  let req: Partial<Request>
  let res: Partial<Response>
  let next: NextFunction

  beforeEach(() => {
    req = {}
    res = {
      status: vi.fn().mockReturnThis(),
      json: vi.fn().mockReturnThis()
    }
    next = vi.fn()
  })

  describe('requirePermission', () => {
    it('should return 401 if no user', () => {
      const middleware = requirePermission('pipeline:read')
      middleware(req as Request, res as Response, next)
      expect(res.status).toHaveBeenCalledWith(401)
    })

    it('should return 403 if missing permission', () => {
      req.user = { userId: '1', username: 'test', roles: ['viewer'], permissions: ['pipeline:read'] }
      const middleware = requirePermission('pipeline:write')
      middleware(req as Request, res as Response, next)
      expect(res.status).toHaveBeenCalledWith(403)
    })

    it('should call next if has permission', () => {
      req.user = { userId: '1', username: 'test', roles: ['admin'], permissions: ['pipeline:read', 'pipeline:write'] }
      const middleware = requirePermission('pipeline:read')
      middleware(req as Request, res as Response, next)
      expect(next).toHaveBeenCalled()
    })

    it('should check all required permissions', () => {
      req.user = { userId: '1', username: 'test', roles: ['admin'], permissions: ['pipeline:read'] }
      const middleware = requirePermission('pipeline:read', 'pipeline:write')
      middleware(req as Request, res as Response, next)
      expect(res.status).toHaveBeenCalledWith(403)
    })
  })

  describe('requireRole', () => {
    it('should return 401 if no user', () => {
      const middleware = requireRole('admin')
      middleware(req as Request, res as Response, next)
      expect(res.status).toHaveBeenCalledWith(401)
    })

    it('should return 403 if wrong role', () => {
      req.user = { userId: '1', username: 'test', roles: ['viewer'], permissions: [] }
      const middleware = requireRole('admin')
      middleware(req as Request, res as Response, next)
      expect(res.status).toHaveBeenCalledWith(403)
    })

    it('should pass if has any matching role', () => {
      req.user = { userId: '1', username: 'test', roles: ['inspector'], permissions: [] }
      const middleware = requireRole('admin', 'inspector')
      middleware(req as Request, res as Response, next)
      expect(next).toHaveBeenCalled()
    })
  })
})
