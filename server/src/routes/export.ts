import { Router, Request, Response } from 'express'
import PDFDocument from 'pdfkit'
import ExcelJS from 'exceljs'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requirePermission } from '../middleware/rbac.js'

export const exportRouter = Router()

exportRouter.post('/report', authenticate, requirePermission('export:execute'), async (req: Request, res: Response) => {
  try {
    const { format = 'pdf', type = 'inspection', startDate, endDate, inspectionId } = req.body

    if (format === 'pdf') {
      await exportPDF(res, type, { startDate, endDate, inspectionId })
    } else if (format === 'excel') {
      await exportExcel(res, type, { startDate, endDate, inspectionId })
    } else {
      res.status(400).json({ error: '不支持的导出格式' })
    }
  } catch {
    res.status(500).json({ error: '导出失败' })
  }
})

async function exportPDF(res: Response, type: string, filters: Record<string, unknown>) {
  const doc = new PDFDocument()
  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename=report_${type}_${Date.now()}.pdf`)
  doc.pipe(res)

  doc.fontSize(20).text('地下管网巡检报告', { align: 'center' })
  doc.moveDown()
  doc.fontSize(12).text(`报告类型: ${type}`)
  doc.text(`生成时间: ${new Date().toLocaleString('zh-CN')}`)
  doc.moveDown()

  if (type === 'inspection' && filters.inspectionId) {
    const inspection = await db('inspections').where('id', filters.inspectionId).first()
    if (inspection) {
      doc.text(`巡检任务: ${inspection.title}`)
      doc.text(`状态: ${inspection.status}`)
      doc.text(`计划时间: ${inspection.planned_start} ~ ${inspection.planned_end}`)
    }
  }

  if (type === 'alert') {
    let query = db('alerts')
    if (filters.startDate) query = query.where('created_at', '>=', filters.startDate as string)
    if (filters.endDate) query = query.where('created_at', '<=', filters.endDate as string)
    const alerts = await query.orderBy('created_at', 'desc').limit(100)

    doc.text(`告警总数: ${alerts.length}`)
    doc.moveDown()
    alerts.forEach((a, i) => {
      doc.text(`${i + 1}. [${a.level}] ${a.title} - ${a.created_at}`)
    })
  }

  if (type === 'pipeline') {
    const stats = await db('pipelines')
      .join('pipeline_layers', 'pipeline_layers.id', 'pipelines.layer_id')
      .groupBy('pipeline_layers.type')
      .select('pipeline_layers.type', db.raw('count(*) as count'), db.raw('sum(length_m) as total_length'))

    doc.text('管线统计:')
    stats.forEach(s => {
      doc.text(`  ${s.type}: ${s.count}条, 总长度${s.total_length || 0}m`)
    })
  }

  doc.end()
}

async function exportExcel(res: Response, type: string, filters: Record<string, unknown>) {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('报告')

  if (type === 'alert') {
    sheet.columns = [
      { header: 'ID', key: 'id', width: 36 },
      { header: '级别', key: 'level', width: 10 },
      { header: '标题', key: 'title', width: 40 },
      { header: '状态', key: 'status', width: 12 },
      { header: '时间', key: 'created_at', width: 24 }
    ]

    let query = db('alerts')
    if (filters.startDate) query = query.where('created_at', '>=', filters.startDate as string)
    if (filters.endDate) query = query.where('created_at', '<=', filters.endDate as string)
    const alerts = await query.orderBy('created_at', 'desc')
    alerts.forEach(a => sheet.addRow(a))
  }

  if (type === 'pipeline') {
    sheet.columns = [
      { header: '名称', key: 'name', width: 30 },
      { header: '类型', key: 'type', width: 12 },
      { header: '管径(m)', key: 'diameter', width: 10 },
      { header: '长度(m)', key: 'length_m', width: 10 },
      { header: '状态', key: 'status', width: 12 }
    ]

    const pipelines = await db('pipelines')
      .join('pipeline_layers', 'pipeline_layers.id', 'pipelines.layer_id')
      .select('pipelines.name', 'pipeline_layers.type', 'pipelines.diameter', 'pipelines.length_m', 'pipelines.status')

    pipelines.forEach(p => sheet.addRow(p))
  }

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  res.setHeader('Content-Disposition', `attachment; filename=report_${type}_${Date.now()}.xlsx`)
  await workbook.xlsx.write(res)
  res.end()
}
