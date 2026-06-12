import { Router, Request, Response } from 'express'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requirePermission } from '../middleware/rbac.js'
import { getIO } from '../config/socket.js'

export const annotationRouter = Router()

annotationRouter.get('/', authenticate, requirePermission('annotation:read'), async (req: Request, res: Response) => {
  try {
    const { pipelineId, type } = req.query
    let query = db('annotations').where('visible', true)

    if (pipelineId) query = query.where('pipeline_id', pipelineId)
    if (type) query = query.where('type', type)

    const annotations = await query.orderBy('created_at', 'desc')
    res.json(annotations.map(a => ({
      id: a.id,
      type: a.type,
      title: a.title,
      content: a.content,
      position: a.position,
      style: a.style,
      pipelineId: a.pipeline_id,
      authorId: a.author_id,
      version: a.version,
      lockOwner: a.lock_owner,
      lockExpires: a.lock_expires,
      createdAt: a.created_at,
      updatedAt: a.updated_at
    })))
  } catch {
    res.status(500).json({ error: '获取标注失败' })
  }
})

annotationRouter.post('/', authenticate, requirePermission('annotation:write'), async (req: Request, res: Response) => {
  try {
    const { type, title, content, position, style, pipelineId } = req.body
    const [annotation] = await db('annotations')
      .insert({
        type,
        title,
        content,
        position: JSON.stringify(position),
        style: JSON.stringify(style || {}),
        pipeline_id: pipelineId,
        author_id: req.user!.userId
      })
      .returning('*')

    getIO().emit('annotation:update', { action: 'create', annotation })
    res.status(201).json(annotation)
  } catch {
    res.status(500).json({ error: '创建标注失败' })
  }
})

annotationRouter.post('/:id/lock', authenticate, requirePermission('annotation:write'), async (req: Request, res: Response) => {
  try {
    const annotation = await db('annotations').where('id', req.params.id).first()
    if (!annotation) return res.status(404).json({ error: '标注不存在' })

    if (annotation.lock_owner && annotation.lock_expires > new Date()) {
      if (annotation.lock_owner !== req.user!.userId) {
        return res.status(409).json({ error: '标注已被其他用户锁定', lockOwner: annotation.lock_owner })
      }
    }

    const lockExpires = new Date(Date.now() + 60000)
    await db('annotations').where('id', req.params.id).update({
      lock_owner: req.user!.userId,
      lock_expires: lockExpires
    })

    getIO().emit('annotation:lock', {
      annotationId: req.params.id,
      lockOwner: req.user!.userId,
      lockExpires
    })

    res.json({ locked: true, expires: lockExpires })
  } catch {
    res.status(500).json({ error: '获取锁失败' })
  }
})

annotationRouter.delete('/:id/lock', authenticate, async (req: Request, res: Response) => {
  try {
    await db('annotations').where({ id: req.params.id, lock_owner: req.user!.userId }).update({
      lock_owner: null,
      lock_expires: null
    })

    getIO().emit('annotation:lock', { annotationId: req.params.id, lockOwner: null })
    res.json({ unlocked: true })
  } catch {
    res.status(500).json({ error: '释放锁失败' })
  }
})

annotationRouter.put('/:id', authenticate, requirePermission('annotation:write'), async (req: Request, res: Response) => {
  try {
    const annotation = await db('annotations').where('id', req.params.id).first()
    if (!annotation) return res.status(404).json({ error: '标注不存在' })

    if (annotation.lock_owner && annotation.lock_owner !== req.user!.userId && annotation.lock_expires > new Date()) {
      return res.status(409).json({ error: '标注已被锁定' })
    }

    const { version } = req.body
    if (version && version !== annotation.version) {
      return res.status(409).json({ error: '版本冲突，请刷新后重试', currentVersion: annotation.version })
    }

    await db('annotation_versions').insert({
      annotation_id: req.params.id,
      version: annotation.version,
      content: annotation.content,
      position: JSON.stringify(annotation.position),
      style: JSON.stringify(annotation.style),
      edited_by: req.user!.userId
    })

    const { content, position, style, title } = req.body
    const [updated] = await db('annotations').where('id', req.params.id).update({
      content,
      position: position ? JSON.stringify(position) : annotation.position,
      style: style ? JSON.stringify(style) : annotation.style,
      title: title || annotation.title,
      version: annotation.version + 1,
      updated_at: new Date()
    }).returning('*')

    getIO().emit('annotation:update', { action: 'update', annotation: updated })
    res.json(updated)
  } catch {
    res.status(500).json({ error: '更新标注失败' })
  }
})
