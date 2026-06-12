import { Router, Request, Response } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import db from '../config/database.js'
import config from '../config/index.js'
import { authenticate } from '../middleware/auth.js'

export const authRouter = Router()

authRouter.post('/login', async (req: Request, res: Response) => {
  try {
    const { username, password } = req.body
    if (!username || !password) {
      return res.status(400).json({ error: '用户名和密码不能为空' })
    }

    const user = await db('users').where({ username, status: 'active' }).first()
    if (!user) {
      return res.status(401).json({ error: '用户名或密码错误' })
    }

    const valid = await bcrypt.compare(password, user.password_hash)
    if (!valid) {
      return res.status(401).json({ error: '用户名或密码错误' })
    }

    const roles = await db('user_roles')
      .join('roles', 'roles.id', 'user_roles.role_id')
      .where('user_roles.user_id', user.id)
      .select('roles.name')

    const permissions = await db('user_roles')
      .join('role_permissions', 'role_permissions.role_id', 'user_roles.role_id')
      .join('permissions', 'permissions.id', 'role_permissions.permission_id')
      .where('user_roles.user_id', user.id)
      .select(db.raw("permissions.resource || ':' || permissions.action as perm"))

    const payload = {
      userId: user.id,
      username: user.username,
      roles: roles.map((r: { name: string }) => r.name),
      permissions: permissions.map((p: { perm: string }) => p.perm)
    }

    const token = jwt.sign(payload, config.jwt.secret, { expiresIn: config.jwt.expiresIn })

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        realName: user.real_name,
        email: user.email,
        roles: payload.roles
      }
    })
  } catch (err) {
    res.status(500).json({ error: '登录失败' })
  }
})

authRouter.post('/register', async (req: Request, res: Response) => {
  try {
    const { username, password, realName, email } = req.body
    if (!username || !password) {
      return res.status(400).json({ error: '用户名和密码不能为空' })
    }

    const existing = await db('users').where({ username }).first()
    if (existing) {
      return res.status(409).json({ error: '用户名已存在' })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    const [user] = await db('users')
      .insert({ username, password_hash: passwordHash, real_name: realName, email })
      .returning(['id', 'username', 'real_name', 'email'])

    const viewerRole = await db('roles').where({ name: 'viewer' }).first()
    if (viewerRole) {
      await db('user_roles').insert({ user_id: user.id, role_id: viewerRole.id })
    }

    res.status(201).json({ id: user.id, username: user.username })
  } catch (err) {
    res.status(500).json({ error: '注册失败' })
  }
})

authRouter.get('/me', authenticate, async (req: Request, res: Response) => {
  const user = await db('users').where({ id: req.user!.userId }).first()
  if (!user) return res.status(404).json({ error: '用户不存在' })

  res.json({
    id: user.id,
    username: user.username,
    realName: user.real_name,
    email: user.email,
    phone: user.phone,
    roles: req.user!.roles,
    permissions: req.user!.permissions
  })
})
