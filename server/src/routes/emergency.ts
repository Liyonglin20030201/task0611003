import { Router, Request, Response } from 'express'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requirePermission } from '../middleware/rbac.js'
import { getIO } from '../config/socket.js'

export const emergencyRouter = Router()

emergencyRouter.get('/active', authenticate, requirePermission('emergency:read'), async (_req: Request, res: Response) => {
  try {
    const emergencies = await db('emergencies')
      .whereIn('status', ['declared', 'escalated', 'resolving'])
      .orderBy('declared_at', 'desc')

    const result = await Promise.all(emergencies.map(async (e) => {
      const personnel = await db('emergency_personnel').where('emergency_id', e.id)
      const linkedAlerts = await db('emergency_alerts')
        .join('alerts', 'alerts.id', 'emergency_alerts.alert_id')
        .where('emergency_alerts.emergency_id', e.id)
        .select('alerts.*')

      return {
        id: e.id,
        title: e.title,
        description: e.description,
        severity: e.severity,
        status: e.status,
        pipelineId: e.pipeline_id,
        location: e.location,
        affectedRadius: e.affected_radius,
        declaredBy: e.declared_by,
        declaredAt: e.declared_at,
        personnel: personnel.map(p => ({
          id: p.id,
          name: p.name,
          role: p.role,
          position: p.position,
          status: p.status
        })),
        alerts: linkedAlerts.map(a => ({
          id: a.id,
          level: a.level,
          title: a.title,
          position: a.position
        }))
      }
    }))

    res.json({ data: result })
  } catch {
    res.status(500).json({ error: '获取活跃应急事件失败' })
  }
})

emergencyRouter.get('/', authenticate, requirePermission('emergency:read'), async (req: Request, res: Response) => {
  try {
    const { status, severity, page = 1, pageSize = 20 } = req.query
    let query = db('emergencies')

    if (status) query = query.where('status', status)
    if (severity) query = query.where('severity', severity)

    const offset = (Number(page) - 1) * Number(pageSize)
    const [{ count }] = await query.clone().count('id as count')
    const emergencies = await query.orderBy('declared_at', 'desc').offset(offset).limit(Number(pageSize))

    res.json({
      data: emergencies.map(e => ({
        id: e.id,
        title: e.title,
        severity: e.severity,
        status: e.status,
        pipelineId: e.pipeline_id,
        location: e.location,
        affectedRadius: e.affected_radius,
        declaredBy: e.declared_by,
        declaredAt: e.declared_at,
        resolvedAt: e.resolved_at,
        createdAt: e.created_at
      })),
      total: Number(count),
      page: Number(page),
      pageSize: Number(pageSize),
      totalPages: Math.ceil(Number(count) / Number(pageSize))
    })
  } catch {
    res.status(500).json({ error: '获取应急列表失败' })
  }
})

emergencyRouter.get('/:id', authenticate, requirePermission('emergency:read'), async (req: Request, res: Response) => {
  try {
    const emergency = await db('emergencies').where('id', req.params.id).first()
    if (!emergency) return res.status(404).json({ error: '应急事件不存在' })

    const personnel = await db('emergency_personnel').where('emergency_id', req.params.id)
    const events = await db('emergency_events').where('emergency_id', req.params.id).orderBy('created_at', 'asc')
    const linkedAlerts = await db('emergency_alerts')
      .join('alerts', 'alerts.id', 'emergency_alerts.alert_id')
      .where('emergency_alerts.emergency_id', req.params.id)
      .select('alerts.*')

    res.json({
      id: emergency.id,
      title: emergency.title,
      description: emergency.description,
      severity: emergency.severity,
      status: emergency.status,
      pipelineId: emergency.pipeline_id,
      location: emergency.location,
      affectedRadius: emergency.affected_radius,
      declaredBy: emergency.declared_by,
      declaredAt: emergency.declared_at,
      escalatedAt: emergency.escalated_at,
      resolvedAt: emergency.resolved_at,
      closedAt: emergency.closed_at,
      resolutionNotes: emergency.resolution_notes,
      metadata: emergency.metadata,
      createdAt: emergency.created_at,
      personnel: personnel.map(p => ({
        id: p.id,
        userId: p.user_id,
        name: p.name,
        role: p.role,
        position: p.position,
        status: p.status,
        dispatchedAt: p.dispatched_at,
        arrivedAt: p.arrived_at
      })),
      events: events.map(ev => ({
        id: ev.id,
        eventType: ev.event_type,
        description: ev.description,
        actorId: ev.actor_id,
        data: ev.data,
        createdAt: ev.created_at
      })),
      alerts: linkedAlerts.map(a => ({
        id: a.id,
        level: a.level,
        status: a.status,
        title: a.title,
        position: a.position,
        value: a.value,
        createdAt: a.created_at
      }))
    })
  } catch {
    res.status(500).json({ error: '获取应急详情失败' })
  }
})

emergencyRouter.post('/', authenticate, requirePermission('emergency:write'), async (req: Request, res: Response) => {
  try {
    const { title, description, severity, pipelineId, location, affectedRadius, linkedAlertIds } = req.body

    const [emergency] = await db('emergencies')
      .insert({
        title,
        description,
        severity: severity || 'level1',
        pipeline_id: pipelineId,
        location: location ? JSON.stringify(location) : null,
        affected_radius: affectedRadius || 0,
        declared_by: req.user!.userId
      })
      .returning('*')

    await db('emergency_events').insert({
      emergency_id: emergency.id,
      event_type: 'declared',
      description: `应急事件已宣布: ${title}`,
      actor_id: req.user!.userId,
      data: JSON.stringify({ severity })
    })

    if (linkedAlertIds?.length) {
      const links = linkedAlertIds.map((alertId: string) => ({
        emergency_id: emergency.id,
        alert_id: alertId
      }))
      await db('emergency_alerts').insert(links)
    }

    getIO().to('scene').emit('emergency:declared', {
      id: emergency.id,
      title: emergency.title,
      severity: emergency.severity,
      status: emergency.status,
      location: emergency.location,
      affectedRadius: emergency.affected_radius
    })

    res.status(201).json(emergency)
  } catch {
    res.status(500).json({ error: '宣布应急事件失败' })
  }
})

emergencyRouter.patch('/:id/escalate', authenticate, requirePermission('emergency:write'), async (req: Request, res: Response) => {
  try {
    const { severity, reason } = req.body
    const [emergency] = await db('emergencies')
      .where('id', req.params.id)
      .update({ severity, status: 'escalated', escalated_at: new Date(), updated_at: new Date() })
      .returning('*')

    if (!emergency) return res.status(404).json({ error: '应急事件不存在' })

    await db('emergency_events').insert({
      emergency_id: emergency.id,
      event_type: 'escalated',
      description: reason || `升级至 ${severity}`,
      actor_id: req.user!.userId,
      data: JSON.stringify({ severity })
    })

    getIO().to('scene').emit('emergency:escalated', { id: emergency.id, severity, status: 'escalated' })
    getIO().to(`emergency:${emergency.id}`).emit('emergency:updated', { id: emergency.id, severity, status: 'escalated' })

    res.json(emergency)
  } catch {
    res.status(500).json({ error: '升级应急事件失败' })
  }
})

emergencyRouter.patch('/:id/resolve', authenticate, requirePermission('emergency:write'), async (req: Request, res: Response) => {
  try {
    const { resolutionNotes } = req.body
    const [emergency] = await db('emergencies')
      .where('id', req.params.id)
      .update({ status: 'resolved', resolved_at: new Date(), resolution_notes: resolutionNotes, updated_at: new Date() })
      .returning('*')

    if (!emergency) return res.status(404).json({ error: '应急事件不存在' })

    await db('emergency_events').insert({
      emergency_id: emergency.id,
      event_type: 'resolved',
      description: resolutionNotes || '应急事件已解决',
      actor_id: req.user!.userId
    })

    getIO().to('scene').emit('emergency:resolved', { id: emergency.id })
    getIO().to(`emergency:${emergency.id}`).emit('emergency:updated', { id: emergency.id, status: 'resolved' })

    res.json(emergency)
  } catch {
    res.status(500).json({ error: '解决应急事件失败' })
  }
})

emergencyRouter.patch('/:id/close', authenticate, requirePermission('emergency:write'), async (req: Request, res: Response) => {
  try {
    const [emergency] = await db('emergencies')
      .where('id', req.params.id)
      .update({ status: 'closed', closed_at: new Date(), updated_at: new Date() })
      .returning('*')

    if (!emergency) return res.status(404).json({ error: '应急事件不存在' })

    await db('emergency_events').insert({
      emergency_id: emergency.id,
      event_type: 'closed',
      description: '应急事件已关闭',
      actor_id: req.user!.userId
    })

    res.json(emergency)
  } catch {
    res.status(500).json({ error: '关闭应急事件失败' })
  }
})

emergencyRouter.post('/:id/personnel', authenticate, requirePermission('emergency:write'), async (req: Request, res: Response) => {
  try {
    const { userId, name, role } = req.body
    const [person] = await db('emergency_personnel')
      .insert({
        emergency_id: req.params.id,
        user_id: userId,
        name,
        role
      })
      .returning('*')

    await db('emergency_events').insert({
      emergency_id: req.params.id,
      event_type: 'personnel_dispatched',
      description: `${name} 已派遣 (${role || '现场人员'})`,
      actor_id: req.user!.userId,
      data: JSON.stringify({ personnelId: person.id, name, role })
    })

    getIO().to(`emergency:${req.params.id}`).emit('emergency:updated', {
      id: req.params.id,
      event: 'personnel_dispatched',
      personnel: { id: person.id, name, role, status: 'dispatched', position: null }
    })

    res.status(201).json(person)
  } catch {
    res.status(500).json({ error: '派遣人员失败' })
  }
})

emergencyRouter.patch('/:id/personnel/:pid', authenticate, requirePermission('emergency:write'), async (req: Request, res: Response) => {
  try {
    const { status, position } = req.body
    const updateData: Record<string, unknown> = { updated_at: new Date() }
    if (status) updateData.status = status
    if (position) updateData.position = JSON.stringify(position)
    if (status === 'on_site') updateData.arrived_at = new Date()

    const [person] = await db('emergency_personnel')
      .where({ id: req.params.pid, emergency_id: req.params.id })
      .update(updateData)
      .returning('*')

    if (!person) return res.status(404).json({ error: '人员不存在' })

    getIO().to(`emergency:${req.params.id}`).emit('emergency:personnel_moved', {
      personnelId: person.id,
      position: person.position,
      status: person.status
    })

    res.json(person)
  } catch {
    res.status(500).json({ error: '更新人员状态失败' })
  }
})

emergencyRouter.post('/:id/alerts', authenticate, requirePermission('emergency:write'), async (req: Request, res: Response) => {
  try {
    const { alertId } = req.body
    await db('emergency_alerts').insert({ emergency_id: req.params.id, alert_id: alertId }).onConflict().ignore()

    await db('emergency_events').insert({
      emergency_id: req.params.id,
      event_type: 'alert_linked',
      description: `关联告警 ${alertId}`,
      actor_id: req.user!.userId,
      data: JSON.stringify({ alertId })
    })

    res.status(201).json({ success: true })
  } catch {
    res.status(500).json({ error: '关联告警失败' })
  }
})

emergencyRouter.get('/:id/events', authenticate, requirePermission('emergency:read'), async (req: Request, res: Response) => {
  try {
    const events = await db('emergency_events')
      .where('emergency_id', req.params.id)
      .orderBy('created_at', 'asc')

    res.json({
      data: events.map(ev => ({
        id: ev.id,
        eventType: ev.event_type,
        description: ev.description,
        actorId: ev.actor_id,
        data: ev.data,
        createdAt: ev.created_at
      }))
    })
  } catch {
    res.status(500).json({ error: '获取事件时间线失败' })
  }
})

emergencyRouter.get('/:id/sensors', authenticate, requirePermission('emergency:read'), async (req: Request, res: Response) => {
  try {
    const emergency = await db('emergencies').where('id', req.params.id).first()
    if (!emergency) return res.status(404).json({ error: '应急事件不存在' })

    let sensors
    if (emergency.pipeline_id) {
      sensors = await db('sensors').where('pipeline_id', emergency.pipeline_id)
    } else {
      sensors = await db('sensors').limit(20)
    }

    const sensorIds = sensors.map((s: { id: string }) => s.id)
    const readings = await db('sensor_readings')
      .whereIn('sensor_id', sensorIds)
      .orderBy('timestamp', 'desc')
      .limit(100)

    res.json({
      sensors: sensors.map((s: Record<string, unknown>) => ({
        id: s.id,
        name: s.name,
        type: s.type,
        position: s.position,
        status: s.status,
        unit: s.unit
      })),
      readings: readings.map((r: Record<string, unknown>) => ({
        sensorId: r.sensor_id,
        value: r.value,
        timestamp: r.timestamp
      }))
    })
  } catch {
    res.status(500).json({ error: '获取传感器数据失败' })
  }
})
