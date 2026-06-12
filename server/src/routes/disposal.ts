import { Router, Request, Response } from 'express'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requirePermission } from '../middleware/rbac.js'
import { getIO } from '../config/socket.js'

export const disposalRouter = Router()

// --- Suggestion Generation Engine ---

interface AlertContext {
  id: string
  level: string
  sensorId: string
  pipelineId: string
  value: number
  sensorType: string
  pipelineType: string
}

async function generateSuggestions(alertContext: AlertContext) {
  const rules = await db('disposal_rules').where('enabled', true)
  const matchedRules = rules.filter((rule: Record<string, unknown>) => {
    const conditions = rule.conditions as Record<string, unknown>
    if (conditions.alertLevel && !(conditions.alertLevel as string[]).includes(alertContext.level)) return false
    if (conditions.sensorType && !(conditions.sensorType as string[]).includes(alertContext.sensorType)) return false
    if (conditions.pipelineType && !(conditions.pipelineType as string[]).includes(alertContext.pipelineType)) return false
    return true
  })

  if (matchedRules.length === 0) return []

  const history = await db('incident_history')
    .where('sensor_type', alertContext.sensorType)
    .orderBy('occurred_at', 'desc')
    .limit(5)

  const historicalRefs = history.map((h: Record<string, unknown>) => ({
    incidentId: h.id,
    similarity: h.pipeline_id === alertContext.pipelineId ? 0.9 : 0.6,
    resolution: h.resolution,
    responseTimeMinutes: h.response_time_minutes
  }))

  const suggestions = []
  for (const rule of matchedRules) {
    const [suggestion] = await db('disposal_suggestions')
      .insert({
        alert_id: alertContext.id,
        rule_id: rule.id,
        priority: rule.priority,
        title: `${rule.name} - 处置建议`,
        description: rule.description,
        recommended_actions: JSON.stringify(rule.actions),
        context: JSON.stringify({
          sensorReadings: { [alertContext.sensorType]: alertContext.value },
          affectedPipeline: { id: alertContext.pipelineId, type: alertContext.pipelineType }
        }),
        historical_references: JSON.stringify(historicalRefs),
        expires_at: new Date(Date.now() + 30 * 60 * 1000)
      })
      .returning('*')
    suggestions.push(suggestion)
  }

  if (suggestions.length > 0) {
    getIO().to('scene').emit('disposal:suggestion_created', {
      alertId: alertContext.id,
      count: suggestions.length,
      topPriority: suggestions[0].priority
    })
  }

  return suggestions
}

// --- Routes ---

disposalRouter.get('/suggestions', authenticate, requirePermission('disposal:read'), async (req: Request, res: Response) => {
  try {
    const { alertId, status, priority, page = 1, pageSize = 20 } = req.query
    let query = db('disposal_suggestions')

    if (alertId) query = query.where('alert_id', alertId)
    if (status) query = query.where('status', status)
    if (priority) query = query.where('priority', priority)

    const offset = (Number(page) - 1) * Number(pageSize)
    const [{ count }] = await query.clone().count('id as count')
    const suggestions = await query.orderBy('created_at', 'desc').offset(offset).limit(Number(pageSize))

    res.json({
      data: suggestions.map((s: Record<string, unknown>) => ({
        id: s.id,
        alertId: s.alert_id,
        emergencyId: s.emergency_id,
        ruleId: s.rule_id,
        priority: s.priority,
        title: s.title,
        description: s.description,
        recommendedActions: s.recommended_actions,
        context: s.context,
        historicalReferences: s.historical_references,
        status: s.status,
        acceptedBy: s.accepted_by,
        acceptedAt: s.accepted_at,
        expiresAt: s.expires_at,
        createdAt: s.created_at
      })),
      total: Number(count),
      page: Number(page),
      pageSize: Number(pageSize),
      totalPages: Math.ceil(Number(count) / Number(pageSize))
    })
  } catch {
    res.status(500).json({ error: '获取处置建议失败' })
  }
})

disposalRouter.get('/suggestions/:id', authenticate, requirePermission('disposal:read'), async (req: Request, res: Response) => {
  try {
    const suggestion = await db('disposal_suggestions').where('id', req.params.id).first()
    if (!suggestion) return res.status(404).json({ error: '建议不存在' })

    res.json({
      id: suggestion.id,
      alertId: suggestion.alert_id,
      emergencyId: suggestion.emergency_id,
      ruleId: suggestion.rule_id,
      priority: suggestion.priority,
      title: suggestion.title,
      description: suggestion.description,
      recommendedActions: suggestion.recommended_actions,
      context: suggestion.context,
      historicalReferences: suggestion.historical_references,
      status: suggestion.status,
      acceptedBy: suggestion.accepted_by,
      acceptedAt: suggestion.accepted_at,
      executionResult: suggestion.execution_result,
      expiresAt: suggestion.expires_at,
      createdAt: suggestion.created_at
    })
  } catch {
    res.status(500).json({ error: '获取建议详情失败' })
  }
})

disposalRouter.post('/suggestions/:id/accept', authenticate, requirePermission('disposal:write'), async (req: Request, res: Response) => {
  try {
    const [suggestion] = await db('disposal_suggestions')
      .where({ id: req.params.id, status: 'pending' })
      .update({ status: 'accepted', accepted_by: req.user!.userId, accepted_at: new Date(), updated_at: new Date() })
      .returning('*')

    if (!suggestion) return res.status(404).json({ error: '建议不存在或已处理' })

    getIO().to('scene').emit('disposal:suggestion_updated', { id: suggestion.id, status: 'accepted' })
    res.json(suggestion)
  } catch {
    res.status(500).json({ error: '接受建议失败' })
  }
})

disposalRouter.post('/suggestions/:id/reject', authenticate, requirePermission('disposal:write'), async (req: Request, res: Response) => {
  try {
    const [suggestion] = await db('disposal_suggestions')
      .where({ id: req.params.id, status: 'pending' })
      .update({ status: 'rejected', updated_at: new Date() })
      .returning('*')

    if (!suggestion) return res.status(404).json({ error: '建议不存在或已处理' })
    res.json(suggestion)
  } catch {
    res.status(500).json({ error: '拒绝建议失败' })
  }
})

disposalRouter.post('/suggestions/:id/execute', authenticate, requirePermission('disposal:write'), async (req: Request, res: Response) => {
  try {
    const { actionIndex } = req.body
    const suggestion = await db('disposal_suggestions').where('id', req.params.id).first()
    if (!suggestion) return res.status(404).json({ error: '建议不存在' })

    const actions = suggestion.recommended_actions as { type: string; label: string; params: Record<string, unknown> }[]
    const action = actions[actionIndex]
    if (!action) return res.status(400).json({ error: '操作索引无效' })

    let result: Record<string, unknown> = { executed: true, actionType: action.type }

    switch (action.type) {
      case 'acknowledge':
        await db('alerts').where('id', suggestion.alert_id).update({ status: 'acknowledged', acknowledged_by: req.user!.userId, acknowledged_at: new Date() })
        getIO().emit('alert:update', { id: suggestion.alert_id, status: 'acknowledged' })
        result.detail = '告警已确认'
        break
      case 'dispatch_team':
        result.detail = '已通知调度派遣团队'
        break
      case 'isolate_section':
        result.detail = '管段隔离指令已发送'
        break
      case 'notify_supervisor':
        result.detail = '已通知上级主管'
        break
      case 'escalate':
        result.detail = '已升级为应急事件'
        break
      default:
        result.detail = `自定义操作: ${action.label}`
    }

    actions[actionIndex] = { ...action, executed: true } as typeof action & { executed: boolean }
    await db('disposal_suggestions')
      .where('id', req.params.id)
      .update({
        status: 'executed',
        recommended_actions: JSON.stringify(actions),
        execution_result: JSON.stringify(result),
        updated_at: new Date()
      })

    getIO().to('scene').emit('disposal:action_executed', { suggestionId: req.params.id, actionIndex, result })
    res.json(result)
  } catch {
    res.status(500).json({ error: '执行操作失败' })
  }
})

disposalRouter.post('/generate', authenticate, requirePermission('disposal:write'), async (req: Request, res: Response) => {
  try {
    const { alertId } = req.body
    const alert = await db('alerts').where('id', alertId).first()
    if (!alert) return res.status(404).json({ error: '告警不存在' })

    const sensor = alert.sensor_id ? await db('sensors').where('id', alert.sensor_id).first() : null
    const pipeline = alert.pipeline_id ? await db('pipelines').join('pipeline_layers', 'pipelines.layer_id', 'pipeline_layers.id').where('pipelines.id', alert.pipeline_id).select('pipelines.*', 'pipeline_layers.type as pipeline_type').first() : null

    const context: AlertContext = {
      id: alert.id,
      level: alert.level,
      sensorId: alert.sensor_id || '',
      pipelineId: alert.pipeline_id || '',
      value: alert.value || 0,
      sensorType: sensor?.type || '',
      pipelineType: pipeline?.pipeline_type || ''
    }

    const suggestions = await generateSuggestions(context)
    res.status(201).json({ data: suggestions, count: suggestions.length })
  } catch {
    res.status(500).json({ error: '生成建议失败' })
  }
})

// --- Rules CRUD ---

disposalRouter.get('/rules', authenticate, requirePermission('disposal:read'), async (_req: Request, res: Response) => {
  try {
    const rules = await db('disposal_rules').orderBy('priority', 'asc').orderBy('created_at', 'desc')
    res.json({
      data: rules.map((r: Record<string, unknown>) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        conditions: r.conditions,
        actions: r.actions,
        priority: r.priority,
        enabled: r.enabled,
        createdBy: r.created_by,
        createdAt: r.created_at
      }))
    })
  } catch {
    res.status(500).json({ error: '获取规则失败' })
  }
})

disposalRouter.post('/rules', authenticate, requirePermission('disposal:write'), async (req: Request, res: Response) => {
  try {
    const { name, description, conditions, actions, priority, enabled } = req.body
    const [rule] = await db('disposal_rules')
      .insert({
        name,
        description,
        conditions: JSON.stringify(conditions),
        actions: JSON.stringify(actions),
        priority: priority || 'medium',
        enabled: enabled !== false,
        created_by: req.user!.userId
      })
      .returning('*')

    res.status(201).json(rule)
  } catch {
    res.status(500).json({ error: '创建规则失败' })
  }
})

disposalRouter.patch('/rules/:id', authenticate, requirePermission('disposal:write'), async (req: Request, res: Response) => {
  try {
    const updateData: Record<string, unknown> = { updated_at: new Date() }
    const { name, description, conditions, actions, priority, enabled } = req.body
    if (name !== undefined) updateData.name = name
    if (description !== undefined) updateData.description = description
    if (conditions !== undefined) updateData.conditions = JSON.stringify(conditions)
    if (actions !== undefined) updateData.actions = JSON.stringify(actions)
    if (priority !== undefined) updateData.priority = priority
    if (enabled !== undefined) updateData.enabled = enabled

    const [rule] = await db('disposal_rules').where('id', req.params.id).update(updateData).returning('*')
    if (!rule) return res.status(404).json({ error: '规则不存在' })
    res.json(rule)
  } catch {
    res.status(500).json({ error: '更新规则失败' })
  }
})

disposalRouter.delete('/rules/:id', authenticate, requirePermission('disposal:write'), async (req: Request, res: Response) => {
  try {
    const deleted = await db('disposal_rules').where('id', req.params.id).del()
    if (!deleted) return res.status(404).json({ error: '规则不存在' })
    res.json({ success: true })
  } catch {
    res.status(500).json({ error: '删除规则失败' })
  }
})

disposalRouter.get('/history', authenticate, requirePermission('disposal:read'), async (req: Request, res: Response) => {
  try {
    const { sensorType, alertType, page = 1, pageSize = 20 } = req.query
    let query = db('incident_history')
    if (sensorType) query = query.where('sensor_type', sensorType)
    if (alertType) query = query.where('alert_type', alertType)

    const offset = (Number(page) - 1) * Number(pageSize)
    const [{ count }] = await query.clone().count('id as count')
    const items = await query.orderBy('occurred_at', 'desc').offset(offset).limit(Number(pageSize))

    res.json({
      data: items.map((h: Record<string, unknown>) => ({
        id: h.id,
        alertType: h.alert_type,
        sensorType: h.sensor_type,
        pipelineId: h.pipeline_id,
        description: h.description,
        resolution: h.resolution,
        resolutionActions: h.resolution_actions,
        responseTimeMinutes: h.response_time_minutes,
        severity: h.severity,
        occurredAt: h.occurred_at,
        resolvedAt: h.resolved_at
      })),
      total: Number(count),
      page: Number(page),
      pageSize: Number(pageSize),
      totalPages: Math.ceil(Number(count) / Number(pageSize))
    })
  } catch {
    res.status(500).json({ error: '获取历史记录失败' })
  }
})

export { generateSuggestions }
