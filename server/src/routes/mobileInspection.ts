import { Router, Request, Response } from 'express'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requirePermission } from '../middleware/rbac.js'
import multer from 'multer'
import path from 'path'
import fs from 'fs'
import config from '../config/index.js'

const uploadDir = path.join(config.upload.dir, 'inspections')
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true })

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname)
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`)
  }
})
const upload = multer({ storage, limits: { fileSize: config.upload.maxFileSize } })

export const mobileInspectionRouter = Router()

mobileInspectionRouter.post('/sync', authenticate, requirePermission('mobile_inspection:write'), async (req: Request, res: Response) => {
  try {
    const { records } = req.body
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ error: '无记录可同步' })
    }

    const synced: string[] = []
    const conflicts: { recordId: string; reason: string }[] = []
    const failed: { recordId: string; error: string }[] = []

    for (const record of records) {
      try {
        const existing = await db('mobile_inspection_records').where('id', record.id).first()

        if (existing && existing.user_id !== req.user!.userId) {
          conflicts.push({ recordId: record.id, reason: '记录归属其他用户' })
          continue
        }

        const row = {
          id: record.id,
          inspection_id: record.inspectionId || null,
          user_id: req.user!.userId,
          checkpoint_index: record.checkpointIndex,
          checkpoint_name: record.checkpointName,
          position: record.position ? JSON.stringify(record.position) : null,
          position_3d: record.position3d ? JSON.stringify(record.position3d) : null,
          notes: record.notes,
          status: record.status || 'normal',
          recorded_at: record.recordedAt,
          synced_at: new Date(),
          sync_status: 'synced',
          device_info: record.deviceInfo ? JSON.stringify(record.deviceInfo) : null
        }

        if (existing) {
          await db('mobile_inspection_records').where('id', record.id).update({ ...row, updated_at: new Date() })
        } else {
          await db('mobile_inspection_records').insert(row)
        }

        synced.push(record.id)
      } catch (err) {
        failed.push({ recordId: record.id, error: '同步失败' })
      }
    }

    res.json({ synced, conflicts, failed })
  } catch {
    res.status(500).json({ error: '同步失败' })
  }
})

mobileInspectionRouter.post('/photos/upload', authenticate, requirePermission('mobile_inspection:write'), upload.array('photos', 10), async (req: Request, res: Response) => {
  try {
    const files = req.files as Express.Multer.File[]
    if (!files?.length) return res.status(400).json({ error: '无文件上传' })

    const metadata = JSON.parse(req.body.metadata || '[]')
    const results: { photoId: string; storagePath: string }[] = []

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const meta = metadata[i] || {}

      const existing = meta.photoId ? await db('mobile_inspection_photos').where('id', meta.photoId).first() : null

      if (existing) {
        await db('mobile_inspection_photos').where('id', meta.photoId).update({
          storage_path: file.path,
          size_bytes: file.size,
          sync_status: 'synced'
        })
      } else {
        await db('mobile_inspection_photos').insert({
          id: meta.photoId || undefined,
          record_id: meta.recordId,
          filename: file.originalname,
          mime_type: file.mimetype,
          size_bytes: file.size,
          storage_path: file.path,
          caption: meta.caption,
          taken_at: meta.takenAt,
          sync_status: 'synced'
        })
      }

      results.push({ photoId: meta.photoId, storagePath: file.path })
    }

    res.json({ uploaded: results.length, results })
  } catch {
    res.status(500).json({ error: '照片上传失败' })
  }
})

mobileInspectionRouter.get('/', authenticate, requirePermission('mobile_inspection:read'), async (req: Request, res: Response) => {
  try {
    const { inspectionId, userId, startDate, endDate, page = 1, pageSize = 20 } = req.query
    let query = db('mobile_inspection_records')

    if (inspectionId) query = query.where('inspection_id', inspectionId)
    if (userId) query = query.where('user_id', userId)
    if (startDate) query = query.where('recorded_at', '>=', startDate)
    if (endDate) query = query.where('recorded_at', '<=', endDate)

    const offset = (Number(page) - 1) * Number(pageSize)
    const [{ count }] = await query.clone().count('id as count')
    const records = await query.orderBy('recorded_at', 'desc').offset(offset).limit(Number(pageSize))

    const recordIds = records.map((r: { id: string }) => r.id)
    const photos = recordIds.length ? await db('mobile_inspection_photos').whereIn('record_id', recordIds) : []

    const photoMap = new Map<string, typeof photos>()
    for (const p of photos) {
      if (!photoMap.has(p.record_id)) photoMap.set(p.record_id, [])
      photoMap.get(p.record_id)!.push(p)
    }

    res.json({
      data: records.map((r: Record<string, unknown>) => ({
        id: r.id,
        inspectionId: r.inspection_id,
        userId: r.user_id,
        checkpointIndex: r.checkpoint_index,
        checkpointName: r.checkpoint_name,
        position: r.position,
        position3d: r.position_3d,
        notes: r.notes,
        status: r.status,
        recordedAt: r.recorded_at,
        syncedAt: r.synced_at,
        syncStatus: r.sync_status,
        photos: (photoMap.get(r.id as string) || []).map((p: Record<string, unknown>) => ({
          id: p.id,
          filename: p.filename,
          mimeType: p.mime_type,
          caption: p.caption,
          takenAt: p.taken_at
        }))
      })),
      total: Number(count),
      page: Number(page),
      pageSize: Number(pageSize),
      totalPages: Math.ceil(Number(count) / Number(pageSize))
    })
  } catch {
    res.status(500).json({ error: '获取巡检记录失败' })
  }
})

mobileInspectionRouter.get('/:id', authenticate, requirePermission('mobile_inspection:read'), async (req: Request, res: Response) => {
  try {
    const record = await db('mobile_inspection_records').where('id', req.params.id).first()
    if (!record) return res.status(404).json({ error: '记录不存在' })

    const photos = await db('mobile_inspection_photos').where('record_id', req.params.id)

    res.json({
      id: record.id,
      inspectionId: record.inspection_id,
      userId: record.user_id,
      checkpointIndex: record.checkpoint_index,
      checkpointName: record.checkpoint_name,
      position: record.position,
      position3d: record.position_3d,
      notes: record.notes,
      status: record.status,
      recordedAt: record.recorded_at,
      syncedAt: record.synced_at,
      syncStatus: record.sync_status,
      deviceInfo: record.device_info,
      photos: photos.map(p => ({
        id: p.id,
        filename: p.filename,
        mimeType: p.mime_type,
        sizeBytes: p.size_bytes,
        caption: p.caption,
        takenAt: p.taken_at
      }))
    })
  } catch {
    res.status(500).json({ error: '获取记录详情失败' })
  }
})

mobileInspectionRouter.get('/photos/:id', authenticate, requirePermission('mobile_inspection:read'), async (req: Request, res: Response) => {
  try {
    const photo = await db('mobile_inspection_photos').where('id', req.params.id).first()
    if (!photo || !photo.storage_path) return res.status(404).json({ error: '照片不存在' })

    res.sendFile(path.resolve(photo.storage_path))
  } catch {
    res.status(500).json({ error: '获取照片失败' })
  }
})

mobileInspectionRouter.delete('/:id', authenticate, requirePermission('mobile_inspection:write'), async (req: Request, res: Response) => {
  try {
    const deleted = await db('mobile_inspection_records').where('id', req.params.id).del()
    if (!deleted) return res.status(404).json({ error: '记录不存在' })
    res.json({ success: true })
  } catch {
    res.status(500).json({ error: '删除记录失败' })
  }
})
