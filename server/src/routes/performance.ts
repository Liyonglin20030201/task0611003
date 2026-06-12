import { Router, Request, Response } from 'express'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requireRole } from '../middleware/rbac.js'

export const performanceRouter = Router()

performanceRouter.get('/logs', authenticate, requireRole('admin'), async (req: Request, res: Response) => {
  try {
    const { type, startTime, endTime, page = 1, pageSize = 50 } = req.query
    let query = db('performance_logs')

    if (type) query = query.where('type', type)
    if (startTime) query = query.where('created_at', '>=', startTime as string)
    if (endTime) query = query.where('created_at', '<=', endTime as string)

    const offset = (Number(page) - 1) * Number(pageSize)
    const [{ count }] = await query.clone().count('id as count')
    const logs = await query.orderBy('created_at', 'desc').offset(offset).limit(Number(pageSize))

    res.json({
      data: logs,
      total: Number(count),
      page: Number(page),
      pageSize: Number(pageSize)
    })
  } catch {
    res.status(500).json({ error: '获取性能日志失败' })
  }
})

performanceRouter.get('/stats', authenticate, requireRole('admin'), async (_req: Request, res: Response) => {
  try {
    const stats = await db('performance_logs')
      .where('created_at', '>=', db.raw("NOW() - INTERVAL '24 hours'"))
      .groupBy('endpoint')
      .select(
        'endpoint',
        db.raw('count(*) as request_count'),
        db.raw('avg(duration_ms)::int as avg_duration'),
        db.raw('max(duration_ms) as max_duration'),
        db.raw('percentile_cont(0.95) WITHIN GROUP (ORDER BY duration_ms)::int as p95')
      )
      .orderBy('request_count', 'desc')

    res.json(stats)
  } catch {
    res.status(500).json({ error: '获取统计失败' })
  }
})
