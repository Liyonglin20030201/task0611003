import { Request, Response, NextFunction } from 'express'
import db from '../config/database.js'

export function performanceMiddleware(req: Request, res: Response, next: NextFunction) {
  const start = Date.now()

  res.on('finish', () => {
    const duration = Date.now() - start
    if (duration > 50) {
      db('performance_logs').insert({
        type: 'api',
        endpoint: req.path,
        method: req.method,
        duration_ms: duration,
        status_code: res.statusCode,
        user_id: req.user?.userId || null,
        metadata: JSON.stringify({
          query: req.query,
          userAgent: req.headers['user-agent']
        })
      }).catch(() => {})
    }
  })

  next()
}
