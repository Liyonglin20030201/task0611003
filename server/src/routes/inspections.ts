import { Router, Request, Response } from 'express'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requirePermission } from '../middleware/rbac.js'
import { getIO } from '../config/socket.js'

export const inspectionRouter = Router()

inspectionRouter.get('/', authenticate, requirePermission('inspection:read'), async (req: Request, res: Response) => {
  try {
    const { status, inspectorId, page = 1, pageSize = 20 } = req.query
    let query = db('inspections')

    if (status) query = query.where('status', status)
    if (inspectorId) query = query.where('inspector_id', inspectorId)

    const offset = (Number(page) - 1) * Number(pageSize)
    const [{ count }] = await query.clone().count('id as count')
    const inspections = await query.orderBy('created_at', 'desc').offset(offset).limit(Number(pageSize))

    res.json({
      data: inspections.map(i => ({
        id: i.id,
        title: i.title,
        inspectorId: i.inspector_id,
        status: i.status,
        plannedStart: i.planned_start,
        plannedEnd: i.planned_end,
        actualStart: i.actual_start,
        actualEnd: i.actual_end,
        notes: i.notes,
        createdAt: i.created_at
      })),
      total: Number(count),
      page: Number(page),
      pageSize: Number(pageSize),
      totalPages: Math.ceil(Number(count) / Number(pageSize))
    })
  } catch {
    res.status(500).json({ error: '获取巡检列表失败' })
  }
})

inspectionRouter.post('/', authenticate, requirePermission('inspection:write'), async (req: Request, res: Response) => {
  try {
    const { title, inspectorId, plannedStart, plannedEnd, notes } = req.body
    const [inspection] = await db('inspections')
      .insert({
        title,
        inspector_id: inspectorId,
        planned_start: plannedStart,
        planned_end: plannedEnd,
        notes,
        created_by: req.user!.userId
      })
      .returning('*')

    res.status(201).json(inspection)
  } catch {
    res.status(500).json({ error: '创建巡检任务失败' })
  }
})

inspectionRouter.put('/:id/route', authenticate, requirePermission('inspection:write'), async (req: Request, res: Response) => {
  try {
    const { waypoints, pipelineIds, totalDistanceM, estimatedDurationMin } = req.body

    await db('inspection_routes').where('inspection_id', req.params.id).del()
    const [route] = await db('inspection_routes')
      .insert({
        inspection_id: req.params.id,
        waypoints: JSON.stringify(waypoints),
        pipeline_ids: pipelineIds,
        total_distance_m: totalDistanceM,
        estimated_duration_min: estimatedDurationMin
      })
      .returning('*')

    res.json(route)
  } catch {
    res.status(500).json({ error: '规划路线失败' })
  }
})

inspectionRouter.get('/:id/track', authenticate, requirePermission('inspection:read'), async (req: Request, res: Response) => {
  try {
    const tracks = await db('inspection_tracks')
      .where('inspection_id', req.params.id)
      .orderBy('timestamp', 'asc')

    res.json(tracks.map(t => ({
      position: t.position,
      timestamp: t.timestamp,
      speed: t.speed,
      heading: t.heading
    })))
  } catch {
    res.status(500).json({ error: '获取轨迹失败' })
  }
})

inspectionRouter.post('/:id/track', authenticate, async (req: Request, res: Response) => {
  try {
    const { position, speed, heading } = req.body
    await db('inspection_tracks').insert({
      inspection_id: req.params.id,
      position: JSON.stringify(position),
      speed,
      heading
    })

    getIO().to(`inspection:${req.params.id}`).emit('inspection:progress', {
      inspectionId: req.params.id,
      position,
      timestamp: new Date()
    })

    res.status(201).json({ success: true })
  } catch {
    res.status(500).json({ error: '记录轨迹失败' })
  }
})

inspectionRouter.put('/:id/status', authenticate, requirePermission('inspection:write'), async (req: Request, res: Response) => {
  try {
    const { status } = req.body
    const updateData: Record<string, unknown> = { status, updated_at: new Date() }

    if (status === 'in_progress') updateData.actual_start = new Date()
    if (status === 'completed') updateData.actual_end = new Date()

    const [inspection] = await db('inspections')
      .where('id', req.params.id)
      .update(updateData)
      .returning('*')

    res.json(inspection)
  } catch {
    res.status(500).json({ error: '更新状态失败' })
  }
})
