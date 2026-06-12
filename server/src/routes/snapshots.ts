import { Router, Request, Response } from 'express'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'

export const snapshotRouter = Router()

snapshotRouter.get('/', authenticate, async (req: Request, res: Response) => {
  try {
    const { startTime, endTime, limit = 100 } = req.query
    let query = db('snapshots')

    if (startTime) query = query.where('timestamp', '>=', startTime as string)
    if (endTime) query = query.where('timestamp', '<=', endTime as string)

    const snapshots = await query.orderBy('timestamp', 'asc').limit(Number(limit))
    res.json(snapshots.map(s => ({
      id: s.id,
      timestamp: s.timestamp,
      type: s.type,
      stateData: s.state_data,
      pipelineStats: s.pipeline_stats,
      alertSummary: s.alert_summary
    })))
  } catch {
    res.status(500).json({ error: '获取快照失败' })
  }
})

snapshotRouter.post('/', authenticate, async (req: Request, res: Response) => {
  try {
    const pipelineStats = await db('pipelines')
      .join('pipeline_layers', 'pipeline_layers.id', 'pipelines.layer_id')
      .groupBy('pipeline_layers.type', 'pipelines.status')
      .select('pipeline_layers.type', 'pipelines.status', db.raw('count(*) as count'))

    const alertSummary = await db('alerts')
      .where('status', 'active')
      .groupBy('level')
      .select('level', db.raw('count(*) as count'))

    const sensorStates = await db('sensors').select('id', 'status', 'type')

    const [snapshot] = await db('snapshots')
      .insert({
        timestamp: new Date(),
        type: 'full',
        state_data: JSON.stringify({ sensors: sensorStates }),
        pipeline_stats: JSON.stringify(pipelineStats),
        alert_summary: JSON.stringify(alertSummary)
      })
      .returning('*')

    res.status(201).json(snapshot)
  } catch {
    res.status(500).json({ error: '创建快照失败' })
  }
})
