import { Router, Request, Response } from 'express'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requirePermission } from '../middleware/rbac.js'

export const sensorRouter = Router()

sensorRouter.get('/', authenticate, requirePermission('sensor:read'), async (req: Request, res: Response) => {
  try {
    const { type, pipelineId, status } = req.query
    let query = db('sensors')

    if (type) query = query.where('type', type)
    if (pipelineId) query = query.where('pipeline_id', pipelineId)
    if (status) query = query.where('status', status)

    const sensors = await query.orderBy('created_at', 'desc')
    res.json(sensors.map(s => ({
      id: s.id,
      pipelineId: s.pipeline_id,
      name: s.name,
      type: s.type,
      position: s.position,
      unit: s.unit,
      thresholdMin: s.threshold_min,
      thresholdMax: s.threshold_max,
      status: s.status
    })))
  } catch {
    res.status(500).json({ error: '获取传感器失败' })
  }
})

sensorRouter.get('/:id/readings', authenticate, requirePermission('sensor:read'), async (req: Request, res: Response) => {
  try {
    const { startTime, endTime, limit = 100 } = req.query
    let query = db('sensor_readings').where('sensor_id', req.params.id)

    if (startTime) query = query.where('timestamp', '>=', startTime as string)
    if (endTime) query = query.where('timestamp', '<=', endTime as string)

    const readings = await query.orderBy('timestamp', 'desc').limit(Number(limit))
    res.json(readings)
  } catch {
    res.status(500).json({ error: '获取读数失败' })
  }
})
