import { Request, Response, NextFunction } from 'express'
import jwt from 'jsonwebtoken'
import config from '../config/index.js'

interface TokenPayload {
  userId: string
  username: string
  roles: string[]
  permissions: string[]
}

declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload
    }
  }
}

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization
  if (!authHeader?.startsWith('Bearer ')) {
    return res.status(401).json({ error: '未提供认证令牌' })
  }

  const token = authHeader.slice(7)
  try {
    const payload = jwt.verify(token, config.jwt.secret) as TokenPayload
    req.user = payload
    next()
  } catch {
    return res.status(401).json({ error: '令牌无效或已过期' })
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization
  if (authHeader?.startsWith('Bearer ')) {
    try {
      req.user = jwt.verify(authHeader.slice(7), config.jwt.secret) as TokenPayload
    } catch { /* ignore */ }
  }
  next()
}
