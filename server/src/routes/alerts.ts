import { Router, Request, Response } from 'express'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requirePermission } from '../middleware/rbac.js'
import { getIO } from '../config/socket.js'
import { generateSuggestions } from './disposal.js'

function generateDedupKey(sensorId: string, alertType: string, timestamp: number): string {
  const windowMs = 300000
  const timeWindow = Math.floor(timestamp / windowMs)
  const raw = `${sensorId}:${alertType}:${timeWindow}`
  let hash = 0
  for (let i = 0; i < raw.length; i++) {
    hash = ((hash << 5) - hash) + raw.charCodeAt(i)
    hash = hash & hash
  }
  return Math.abs(hash).toString(16).padStart(8, '0').substring(0, 16)
}

export const alertRouter = Router()

alertRouter.get('/', authenticate, requirePermission('alert:read'), async (req: Request, res: Response) => {
  try {
    const { status, level, page = 1, pageSize = 50 } = req.query
    let query = db('alerts')

    if (status) query = query.where('status', status)
    if (level) query = query.where('level', level)

    const offset = (Number(page) - 1) * Number(pageSize)
    const [{ count }] = await query.clone().count('id as count')

    const alerts = await query
      .orderBy('created_at', 'desc')
      .offset(offset)
      .limit(Number(pageSize))

    res.json({
      data: alerts.map(a => ({
        id: a.id,
        ruleId: a.rule_id,
        sensorId: a.sensor_id,
        pipelineId: a.pipeline_id,
        level: a.level,
        status: a.status,
        title: a.title,
        description: a.description,
        position: a.position,
        dedupKey: a.dedup_key,
        value: a.value,
        createdAt: a.created_at
      })),
      total: Number(count),
      page: Number(page),
      pageSize: Number(pageSize),
      totalPages: Math.ceil(Number(count) / Number(pageSize))
    })
  } catch {
    res.status(500).json({ error: '获取告警失败' })
  }
})

alertRouter.post('/:id/acknowledge', authenticate, requirePermission('alert:acknowledge'), async (req: Request, res: Response) => {
  try {
    const [alert] = await db('alerts')
      .where({ id: req.params.id, status: 'active' })
      .update({
        status: 'acknowledged',
        acknowledged_by: req.user!.userId,
        acknowledged_at: new Date()
      })
      .returning('*')

    if (!alert) return res.status(404).json({ error: '告警不存在或已处理' })

    getIO().emit('alert:update', { id: alert.id, status: 'acknowledged' })
    res.json(alert)
  } catch {
    res.status(500).json({ error: '确认告警失败' })
  }
})

alertRouter.post('/trigger', authenticate, async (req: Request, res: Response) => {
  try {
    const { sensorId, level, title, description, value, position } = req.body

    const dedupKey = generateDedupKey(sensorId, level, Date.now())

    const existing = await db('alerts')
      .where({ dedup_key: dedupKey, status: 'active' })
      .first()

    if (existing) {
      return res.status(409).json({ error: '重复告警已被抑制', existingId: existing.id })
    }

    const sensor = await db('sensors').where({ id: sensorId }).first()
    const [alert] = await db('alerts')
      .insert({
        sensor_id: sensorId,
        pipeline_id: sensor?.pipeline_id,
        level,
        title,
        description,
        value,
        position: JSON.stringify(position || sensor?.position),
        dedup_key: dedupKey
      })
      .returning('*')

    getIO().emit('alert:new', {
      id: alert.id,
      level: alert.level,
      title: alert.title,
      position: alert.position,
      sensorId: alert.sensor_id,
      createdAt: alert.created_at
    })

    // Auto-generate disposal suggestions
    const pipeline = sensor?.pipeline_id
      ? await db('pipelines').join('pipeline_layers', 'pipelines.layer_id', 'pipeline_layers.id').where('pipelines.id', sensor.pipeline_id).select('pipeline_layers.type as pipeline_type').first()
      : null
    generateSuggestions({
      id: alert.id,
      level: alert.level,
      sensorId: sensorId || '',
      pipelineId: sensor?.pipeline_id || '',
      value: value || 0,
      sensorType: sensor?.type || '',
      pipelineType: pipeline?.pipeline_type || ''
    }).catch(() => {})

    res.status(201).json(alert)
  } catch {
    res.status(500).json({ error: '创建告警失败' })
  }
})
