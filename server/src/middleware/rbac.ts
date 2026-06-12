import { Request, Response, NextFunction } from 'express'

export function requirePermission(...requiredPermissions: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: '未认证' })
    }

    const userPermissions = req.user.permissions || []
    const hasPermission = requiredPermissions.every(p => userPermissions.includes(p))

    if (!hasPermission) {
      return res.status(403).json({
        error: '权限不足',
        required: requiredPermissions,
        current: userPermissions
      })
    }

    next()
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: '未认证' })
    }

    const userRoles = req.user.roles || []
    const hasRole = roles.some(r => userRoles.includes(r))

    if (!hasRole) {
      return res.status(403).json({ error: '角色权限不足' })
    }

    next()
  }
}
