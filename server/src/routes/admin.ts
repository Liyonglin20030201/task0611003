import { Router, Request, Response } from 'express'
import db from '../config/database.js'
import { authenticate } from '../middleware/auth.js'
import { requireRole } from '../middleware/rbac.js'

export const adminRouter = Router()

adminRouter.use(authenticate, requireRole('admin'))

adminRouter.get('/users', async (req: Request, res: Response) => {
  try {
    const users = await db('users')
      .select('id', 'username', 'real_name', 'email', 'phone', 'status', 'created_at')
      .orderBy('created_at', 'desc')

    const userRoles = await db('user_roles')
      .join('roles', 'roles.id', 'user_roles.role_id')
      .select('user_roles.user_id', 'roles.name as role_name')

    const roleMap = new Map<string, string[]>()
    userRoles.forEach(ur => {
      const roles = roleMap.get(ur.user_id) || []
      roles.push(ur.role_name)
      roleMap.set(ur.user_id, roles)
    })

    res.json(users.map(u => ({
      ...u,
      realName: u.real_name,
      roles: roleMap.get(u.id) || []
    })))
  } catch {
    res.status(500).json({ error: '获取用户列表失败' })
  }
})

adminRouter.put('/users/:id/roles', async (req: Request, res: Response) => {
  try {
    const { roleNames } = req.body
    const userId = req.params.id

    const roles = await db('roles').whereIn('name', roleNames)
    if (roles.length !== roleNames.length) {
      return res.status(400).json({ error: '部分角色不存在' })
    }

    await db('user_roles').where('user_id', userId).del()
    await db('user_roles').insert(roles.map(r => ({ user_id: userId, role_id: r.id })))

    res.json({ success: true, roles: roleNames })
  } catch {
    res.status(500).json({ error: '分配角色失败' })
  }
})

adminRouter.put('/users/:id/status', async (req: Request, res: Response) => {
  try {
    const { status } = req.body
    await db('users').where('id', req.params.id).update({ status, updated_at: new Date() })
    res.json({ success: true })
  } catch {
    res.status(500).json({ error: '更新状态失败' })
  }
})
