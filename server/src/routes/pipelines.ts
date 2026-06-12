import { Router, Request, Response } from 'express'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requirePermission } from '../middleware/rbac.js'

export const pipelineRouter = Router()

pipelineRouter.get('/', authenticate, requirePermission('pipeline:read'), async (req: Request, res: Response) => {
  try {
    const { type, status, page = 1, pageSize = 100 } = req.query
    let query = db('pipelines').join('pipeline_layers', 'pipeline_layers.id', 'pipelines.layer_id')

    if (type) query = query.where('pipeline_layers.type', type)
    if (status) query = query.where('pipelines.status', status)

    const offset = (Number(page) - 1) * Number(pageSize)
    const [{ count }] = await query.clone().count('pipelines.id as count')

    const pipelines = await query
      .select(
        'pipelines.*',
        'pipeline_layers.type as layer_type',
        'pipeline_layers.color as layer_color',
        'pipeline_layers.name as layer_name'
      )
      .orderBy('pipelines.created_at', 'desc')
      .offset(offset)
      .limit(Number(pageSize))

    res.json({
      data: pipelines.map(p => ({
        id: p.id,
        layerId: p.layer_id,
        name: p.name,
        material: p.material,
        diameter: p.diameter,
        depth: p.depth,
        status: p.status,
        pathPoints: p.path_points,
        lengthM: p.length_m,
        layerType: p.layer_type,
        layerColor: p.layer_color,
        layerName: p.layer_name
      })),
      total: Number(count),
      page: Number(page),
      pageSize: Number(pageSize),
      totalPages: Math.ceil(Number(count) / Number(pageSize))
    })
  } catch (err) {
    res.status(500).json({ error: '获取管线数据失败' })
  }
})

pipelineRouter.get('/layers', authenticate, async (_req: Request, res: Response) => {
  const layers = await db('pipeline_layers').orderBy('z_order')
  res.json(layers)
})

pipelineRouter.get('/:id', authenticate, requirePermission('pipeline:read'), async (req: Request, res: Response) => {
  const pipeline = await db('pipelines')
    .join('pipeline_layers', 'pipeline_layers.id', 'pipelines.layer_id')
    .where('pipelines.id', req.params.id)
    .select('pipelines.*', 'pipeline_layers.type as layer_type', 'pipeline_layers.color as layer_color')
    .first()

  if (!pipeline) return res.status(404).json({ error: '管线不存在' })
  res.json(pipeline)
})
