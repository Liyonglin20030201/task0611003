import { Router, Request, Response } from 'express'
import multer from 'multer'
import { parse } from 'csv-parse'
import { Readable } from 'stream'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requirePermission } from '../middleware/rbac.js'
import { getIO } from '../config/socket.js'

const upload = multer({ limits: { fileSize: 50 * 1024 * 1024 } })

export const importRouter = Router()

importRouter.post('/upload', authenticate, requirePermission('import:execute'), upload.single('file'), async (req: Request, res: Response) => {
  try {
    if (!req.file) return res.status(400).json({ error: '未上传文件' })

    const [task] = await db('import_tasks')
      .insert({
        filename: req.file.originalname,
        file_type: req.file.mimetype,
        file_size: req.file.size,
        status: 'validating',
        uploaded_by: req.user!.userId
      })
      .returning('*')

    processImport(task.id, req.file.buffer)
    res.status(201).json({ taskId: task.id, status: 'validating' })
  } catch {
    res.status(500).json({ error: '上传失败' })
  }
})

async function processImport(taskId: string, buffer: Buffer) {
  try {
    await db('import_tasks').where('id', taskId).update({ status: 'processing', started_at: new Date() })
    getIO().emit('import:progress', { taskId, status: 'processing', processed: 0 })

    const records: Record<string, unknown>[] = []
    const errors: { row: number; message: string }[] = []

    const parser = Readable.from(buffer).pipe(parse({ columns: true, skip_empty_lines: true }))
    let rowNum = 0

    for await (const record of parser) {
      rowNum++
      try {
        if (!record.name || !record.type || !record.path_points) {
          errors.push({ row: rowNum, message: '缺少必填字段(name, type, path_points)' })
          continue
        }
        const pathPoints = JSON.parse(record.path_points)
        if (!Array.isArray(pathPoints) || pathPoints.length < 2) {
          errors.push({ row: rowNum, message: 'path_points格式错误' })
          continue
        }
        records.push({ ...record, path_points: pathPoints })
      } catch (e) {
        errors.push({ row: rowNum, message: `解析错误: ${(e as Error).message}` })
      }
    }

    await db('import_tasks').where('id', taskId).update({ total_records: rowNum })

    const batchSize = 100
    let processed = 0
    const trx = await db.transaction()

    try {
      for (let i = 0; i < records.length; i += batchSize) {
        const batch = records.slice(i, i + batchSize)
        const insertData = batch.map(r => {
          return {
            layer_id: db.raw(`(SELECT id FROM pipeline_layers WHERE type = ?)`, [r.type]),
            name: r.name,
            material: r.material || null,
            diameter: Number(r.diameter) || 0.2,
            depth: Number(r.depth) || null,
            path_points: JSON.stringify(r.path_points),
            length_m: Number(r.length_m) || null
          }
        })

        await trx('pipelines').insert(insertData)
        processed += batch.length

        getIO().emit('import:progress', { taskId, status: 'processing', processed, total: rowNum })
      }

      await trx.commit()

      await db('import_tasks').where('id', taskId).update({
        status: 'completed',
        processed_records: processed,
        error_records: errors.length,
        errors: JSON.stringify(errors),
        completed_at: new Date()
      })

      getIO().emit('import:progress', { taskId, status: 'completed', processed, errors: errors.length })
    } catch (e) {
      await trx.rollback()
      await db('import_tasks').where('id', taskId).update({
        status: 'failed',
        errors: JSON.stringify([{ row: 0, message: `批量插入失败: ${(e as Error).message}` }]),
        completed_at: new Date()
      })
      getIO().emit('import:progress', { taskId, status: 'failed', error: (e as Error).message })
    }
  } catch (e) {
    await db('import_tasks').where('id', taskId).update({
      status: 'failed',
      errors: JSON.stringify([{ row: 0, message: (e as Error).message }]),
      completed_at: new Date()
    })
  }
}

importRouter.get('/:id/progress', authenticate, async (req: Request, res: Response) => {
  const task = await db('import_tasks').where('id', req.params.id).first()
  if (!task) return res.status(404).json({ error: '任务不存在' })
  res.json({
    id: task.id,
    filename: task.filename,
    status: task.status,
    totalRecords: task.total_records,
    processedRecords: task.processed_records,
    errorRecords: task.error_records,
    errors: task.errors
  })
})
