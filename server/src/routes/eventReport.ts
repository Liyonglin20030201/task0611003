import { Router, Request, Response } from 'express'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requirePermission } from '../middleware/rbac.js'
import PDFDocument from 'pdfkit'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import config from '../config/index.js'

const reportUploadDir = path.join(config.upload.dir, 'reports')
if (!fs.existsSync(reportUploadDir)) fs.mkdirSync(reportUploadDir, { recursive: true })

const upload = multer({ dest: reportUploadDir, limits: { fileSize: config.upload.maxFileSize } })

export const eventReportRouter = Router()

eventReportRouter.get('/', authenticate, requirePermission('event_report:read'), async (req: Request, res: Response) => {
  try {
    const { status, emergencyId, startDate, endDate, page = 1, pageSize = 20 } = req.query
    let query = db('event_reports')

    if (status) query = query.where('status', status)
    if (emergencyId) query = query.where('emergency_id', emergencyId)
    if (startDate) query = query.where('created_at', '>=', startDate)
    if (endDate) query = query.where('created_at', '<=', endDate)

    const offset = (Number(page) - 1) * Number(pageSize)
    const [{ count }] = await query.clone().count('id as count')
    const reports = await query.orderBy('created_at', 'desc').offset(offset).limit(Number(pageSize))

    res.json({
      data: reports.map((r: Record<string, unknown>) => ({
        id: r.id,
        title: r.title,
        emergencyId: r.emergency_id,
        status: r.status,
        summary: r.summary,
        metrics: r.metrics,
        createdBy: r.created_by,
        createdAt: r.created_at,
        updatedAt: r.updated_at
      })),
      total: Number(count),
      page: Number(page),
      pageSize: Number(pageSize),
      totalPages: Math.ceil(Number(count) / Number(pageSize))
    })
  } catch {
    res.status(500).json({ error: '获取报告列表失败' })
  }
})

eventReportRouter.get('/:id', authenticate, requirePermission('event_report:read'), async (req: Request, res: Response) => {
  try {
    const report = await db('event_reports').where('id', req.params.id).first()
    if (!report) return res.status(404).json({ error: '报告不存在' })

    const attachments = await db('report_attachments').where('report_id', req.params.id)

    res.json({
      id: report.id,
      title: report.title,
      emergencyId: report.emergency_id,
      status: report.status,
      summary: report.summary,
      timeline: report.timeline,
      affectedPipelines: report.affected_pipelines,
      affectedSensors: report.affected_sensors,
      personnelInvolved: report.personnel_involved,
      metrics: report.metrics,
      rootCause: report.root_cause,
      recommendations: report.recommendations,
      lessonsLearned: report.lessons_learned,
      createdBy: report.created_by,
      reviewedBy: report.reviewed_by,
      finalizedAt: report.finalized_at,
      createdAt: report.created_at,
      updatedAt: report.updated_at,
      attachments: attachments.map((a: Record<string, unknown>) => ({
        id: a.id,
        filename: a.filename,
        mimeType: a.mime_type,
        description: a.description,
        createdAt: a.created_at
      }))
    })
  } catch {
    res.status(500).json({ error: '获取报告详情失败' })
  }
})

eventReportRouter.post('/', authenticate, requirePermission('event_report:write'), async (req: Request, res: Response) => {
  try {
    const { title, emergencyId, summary } = req.body
    const [report] = await db('event_reports')
      .insert({
        title,
        emergency_id: emergencyId,
        summary,
        created_by: req.user!.userId
      })
      .returning('*')

    res.status(201).json(report)
  } catch {
    res.status(500).json({ error: '创建报告失败' })
  }
})

eventReportRouter.post('/generate', authenticate, requirePermission('event_report:write'), async (req: Request, res: Response) => {
  try {
    const { emergencyId, includeAlertDetails, includeSensorReadings } = req.body

    const emergency = await db('emergencies').where('id', emergencyId).first()
    if (!emergency) return res.status(404).json({ error: '应急事件不存在' })

    const events = await db('emergency_events').where('emergency_id', emergencyId).orderBy('created_at', 'asc')
    const personnel = await db('emergency_personnel').where('emergency_id', emergencyId)
    const linkedAlerts = await db('emergency_alerts')
      .join('alerts', 'alerts.id', 'emergency_alerts.alert_id')
      .where('emergency_alerts.emergency_id', emergencyId)
      .select('alerts.*')

    // Build timeline
    const timeline = events.map((ev: Record<string, unknown>) => ({
      timestamp: ev.created_at,
      type: ev.event_type === 'declared' ? 'alert_triggered' :
            ev.event_type === 'escalated' ? 'escalated' :
            ev.event_type === 'personnel_dispatched' ? 'personnel_dispatched' :
            ev.event_type === 'resolved' ? 'resolved' : 'action_taken',
      description: ev.description,
      actorName: '',
      data: ev.data
    }))

    if (includeAlertDetails && linkedAlerts.length) {
      for (const alert of linkedAlerts) {
        timeline.push({
          timestamp: alert.created_at,
          type: 'alert_triggered',
          description: `告警: ${alert.title} (${alert.level})`,
          actorName: '',
          data: { alertId: alert.id, level: alert.level, value: alert.value }
        })
      }
      timeline.sort((a: { timestamp: string }, b: { timestamp: string }) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
    }

    // Affected pipelines
    const affectedPipelines = []
    if (emergency.pipeline_id) {
      const pipeline = await db('pipelines').where('id', emergency.pipeline_id).first()
      if (pipeline) affectedPipelines.push({ pipelineId: pipeline.id, name: pipeline.name, section: '' })
    }

    // Affected sensors
    const affectedSensors = []
    if (emergency.pipeline_id) {
      const sensors = await db('sensors').where('pipeline_id', emergency.pipeline_id)
      for (const s of sensors) {
        const sensorData: { sensorId: string; name: string; type: string; readings?: { timestamp: string; value: number }[] } = {
          sensorId: s.id,
          name: s.name,
          type: s.type
        }
        if (includeSensorReadings) {
          const readings = await db('sensor_readings')
            .where('sensor_id', s.id)
            .where('timestamp', '>=', emergency.declared_at)
            .orderBy('timestamp', 'asc')
            .limit(50)
          sensorData.readings = readings.map((r: { timestamp: string; value: number }) => ({ timestamp: r.timestamp, value: r.value }))
        }
        affectedSensors.push(sensorData)
      }
    }

    // Personnel involved
    const personnelInvolved = personnel.map((p: Record<string, unknown>) => ({
      userId: p.user_id,
      name: p.name,
      role: p.role || '现场人员',
      actions: [p.status === 'completed' ? '已完成任务' : `状态: ${p.status}`],
      responseTimeMin: p.arrived_at && p.dispatched_at
        ? Math.round((new Date(p.arrived_at as string).getTime() - new Date(p.dispatched_at as string).getTime()) / 60000)
        : undefined
    }))

    // Calculate metrics
    const declaredAt = new Date(emergency.declared_at).getTime()
    const resolvedAt = emergency.resolved_at ? new Date(emergency.resolved_at).getTime() : null

    const firstAck = linkedAlerts.find((a: { status: string }) => a.status !== 'active')
    const firstDispatch = personnel[0]
    const firstArrival = personnel.find((p: { status: string }) => p.status === 'on_site' || p.status === 'completed')

    const metrics = {
      totalDurationMin: resolvedAt ? Math.round((resolvedAt - declaredAt) / 60000) : undefined,
      totalResponseTimeMin: resolvedAt ? Math.round((resolvedAt - declaredAt) / 60000) : undefined,
      detectionToAckMin: firstAck?.acknowledged_at
        ? Math.round((new Date(firstAck.acknowledged_at).getTime() - declaredAt) / 60000)
        : undefined,
      ackToDispatchMin: firstDispatch?.dispatched_at && firstAck?.acknowledged_at
        ? Math.round((new Date(firstDispatch.dispatched_at as string).getTime() - new Date(firstAck.acknowledged_at).getTime()) / 60000)
        : undefined,
      dispatchToArrivalMin: firstArrival?.arrived_at && firstDispatch?.dispatched_at
        ? Math.round((new Date(firstArrival.arrived_at as string).getTime() - new Date(firstDispatch.dispatched_at as string).getTime()) / 60000)
        : undefined,
      alertCount: linkedAlerts.length,
      personnelCount: personnel.length
    }

    const [report] = await db('event_reports')
      .insert({
        title: `事件报告 - ${emergency.title}`,
        emergency_id: emergencyId,
        summary: emergency.description || `${emergency.title} 应急事件处置报告`,
        timeline: JSON.stringify(timeline),
        affected_pipelines: JSON.stringify(affectedPipelines),
        affected_sensors: JSON.stringify(affectedSensors),
        personnel_involved: JSON.stringify(personnelInvolved),
        metrics: JSON.stringify(metrics),
        created_by: req.user!.userId
      })
      .returning('*')

    res.status(201).json({
      id: report.id,
      title: report.title,
      emergencyId: report.emergency_id,
      status: report.status,
      summary: report.summary,
      timeline,
      affectedPipelines,
      affectedSensors,
      personnelInvolved,
      metrics,
      createdAt: report.created_at
    })
  } catch {
    res.status(500).json({ error: '生成报告失败' })
  }
})

eventReportRouter.patch('/:id', authenticate, requirePermission('event_report:write'), async (req: Request, res: Response) => {
  try {
    const updateData: Record<string, unknown> = { updated_at: new Date() }
    const { title, summary, timeline, affectedPipelines, affectedSensors, personnelInvolved, rootCause, recommendations, lessonsLearned } = req.body

    if (title !== undefined) updateData.title = title
    if (summary !== undefined) updateData.summary = summary
    if (timeline !== undefined) updateData.timeline = JSON.stringify(timeline)
    if (affectedPipelines !== undefined) updateData.affected_pipelines = JSON.stringify(affectedPipelines)
    if (affectedSensors !== undefined) updateData.affected_sensors = JSON.stringify(affectedSensors)
    if (personnelInvolved !== undefined) updateData.personnel_involved = JSON.stringify(personnelInvolved)
    if (rootCause !== undefined) updateData.root_cause = rootCause
    if (recommendations !== undefined) updateData.recommendations = recommendations
    if (lessonsLearned !== undefined) updateData.lessons_learned = lessonsLearned

    const [report] = await db('event_reports').where('id', req.params.id).update(updateData).returning('*')
    if (!report) return res.status(404).json({ error: '报告不存在' })
    res.json(report)
  } catch {
    res.status(500).json({ error: '更新报告失败' })
  }
})

eventReportRouter.patch('/:id/status', authenticate, requirePermission('event_report:write'), async (req: Request, res: Response) => {
  try {
    const { status } = req.body
    const updateData: Record<string, unknown> = { status, updated_at: new Date() }

    if (status === 'review') updateData.reviewed_by = req.user!.userId
    if (status === 'final') updateData.finalized_at = new Date()

    const [report] = await db('event_reports').where('id', req.params.id).update(updateData).returning('*')
    if (!report) return res.status(404).json({ error: '报告不存在' })
    res.json(report)
  } catch {
    res.status(500).json({ error: '更新状态失败' })
  }
})

eventReportRouter.delete('/:id', authenticate, requirePermission('event_report:write'), async (req: Request, res: Response) => {
  try {
    const report = await db('event_reports').where('id', req.params.id).first()
    if (!report) return res.status(404).json({ error: '报告不存在' })
    if (report.status !== 'draft') return res.status(400).json({ error: '仅可删除草稿报告' })

    await db('event_reports').where('id', req.params.id).del()
    res.json({ success: true })
  } catch {
    res.status(500).json({ error: '删除报告失败' })
  }
})

eventReportRouter.get('/:id/export/pdf', authenticate, requirePermission('event_report:read'), async (req: Request, res: Response) => {
  try {
    const report = await db('event_reports').where('id', req.params.id).first()
    if (!report) return res.status(404).json({ error: '报告不存在' })

    const doc = new PDFDocument({ size: 'A4', margin: 50 })
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="report-${report.id}.pdf"`)
    doc.pipe(res)

    // Header
    doc.fontSize(20).text(report.title, { align: 'center' })
    doc.moveDown(0.5)
    doc.fontSize(10).fillColor('#666')
      .text(`状态: ${report.status} | 创建时间: ${new Date(report.created_at).toLocaleString('zh-CN')}`, { align: 'center' })
    doc.moveDown(1)

    // Summary
    if (report.summary) {
      doc.fontSize(14).fillColor('#000').text('概要')
      doc.moveDown(0.3)
      doc.fontSize(11).fillColor('#333').text(report.summary)
      doc.moveDown(1)
    }

    // Timeline
    const timeline = report.timeline || []
    if (timeline.length) {
      doc.fontSize(14).fillColor('#000').text('事件时间线')
      doc.moveDown(0.3)
      for (const entry of timeline) {
        const time = new Date(entry.timestamp).toLocaleString('zh-CN')
        doc.fontSize(10).fillColor('#333').text(`[${time}] ${entry.description}`)
      }
      doc.moveDown(1)
    }

    // Metrics
    const metrics = report.metrics || {}
    if (Object.keys(metrics).length) {
      doc.fontSize(14).fillColor('#000').text('响应指标')
      doc.moveDown(0.3)
      if (metrics.totalDurationMin != null) doc.fontSize(10).text(`总持续时间: ${metrics.totalDurationMin} 分钟`)
      if (metrics.detectionToAckMin != null) doc.fontSize(10).text(`发现到确认: ${metrics.detectionToAckMin} 分钟`)
      if (metrics.ackToDispatchMin != null) doc.fontSize(10).text(`确认到派遣: ${metrics.ackToDispatchMin} 分钟`)
      if (metrics.dispatchToArrivalMin != null) doc.fontSize(10).text(`派遣到到达: ${metrics.dispatchToArrivalMin} 分钟`)
      if (metrics.alertCount != null) doc.fontSize(10).text(`告警数量: ${metrics.alertCount}`)
      if (metrics.personnelCount != null) doc.fontSize(10).text(`参与人员: ${metrics.personnelCount}`)
      doc.moveDown(1)
    }

    // Affected infrastructure
    const pipelines = report.affected_pipelines || []
    if (pipelines.length) {
      doc.fontSize(14).fillColor('#000').text('受影响管线')
      doc.moveDown(0.3)
      for (const p of pipelines) {
        doc.fontSize(10).fillColor('#333').text(`- ${p.name}${p.section ? ` (${p.section})` : ''}`)
      }
      doc.moveDown(1)
    }

    // Personnel
    const personnelList = report.personnel_involved || []
    if (personnelList.length) {
      doc.fontSize(14).fillColor('#000').text('参与人员')
      doc.moveDown(0.3)
      for (const p of personnelList) {
        doc.fontSize(10).fillColor('#333').text(`- ${p.name} (${p.role})${p.responseTimeMin ? ` - 响应 ${p.responseTimeMin}min` : ''}`)
      }
      doc.moveDown(1)
    }

    // Root cause
    if (report.root_cause) {
      doc.fontSize(14).fillColor('#000').text('根因分析')
      doc.moveDown(0.3)
      doc.fontSize(11).fillColor('#333').text(report.root_cause)
      doc.moveDown(1)
    }

    // Recommendations
    if (report.recommendations) {
      doc.fontSize(14).fillColor('#000').text('改进建议')
      doc.moveDown(0.3)
      doc.fontSize(11).fillColor('#333').text(report.recommendations)
      doc.moveDown(1)
    }

    // Lessons learned
    if (report.lessons_learned) {
      doc.fontSize(14).fillColor('#000').text('经验教训')
      doc.moveDown(0.3)
      doc.fontSize(11).fillColor('#333').text(report.lessons_learned)
    }

    doc.end()
  } catch {
    res.status(500).json({ error: '导出PDF失败' })
  }
})

eventReportRouter.post('/:id/attachments', authenticate, requirePermission('event_report:write'), upload.single('file'), async (req: Request, res: Response) => {
  try {
    const file = req.file
    if (!file) return res.status(400).json({ error: '未上传文件' })

    const [attachment] = await db('report_attachments')
      .insert({
        report_id: req.params.id,
        filename: file.originalname,
        mime_type: file.mimetype,
        storage_path: file.path,
        description: req.body.description
      })
      .returning('*')

    res.status(201).json(attachment)
  } catch {
    res.status(500).json({ error: '上传附件失败' })
  }
})

eventReportRouter.get('/:id/attachments/:aid', authenticate, requirePermission('event_report:read'), async (req: Request, res: Response) => {
  try {
    const attachment = await db('report_attachments').where({ id: req.params.aid, report_id: req.params.id }).first()
    if (!attachment) return res.status(404).json({ error: '附件不存在' })

    res.sendFile(path.resolve(attachment.storage_path))
  } catch {
    res.status(500).json({ error: '下载附件失败' })
  }
})
