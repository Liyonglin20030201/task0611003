import { Server, Socket } from 'socket.io'
import jwt from 'jsonwebtoken'
import config from '../config/index.js'

interface TokenPayload {
  userId: string
  username: string
  roles: string[]
  permissions: string[]
}

export function setupWebSocket(io: Server) {
  io.use((socket, next) => {
    const token = socket.handshake.auth.token
    if (!token) return next(new Error('未提供认证令牌'))

    try {
      const payload = jwt.verify(token, config.jwt.secret) as TokenPayload
      socket.data.user = payload
      next()
    } catch {
      next(new Error('令牌无效'))
    }
  })

  io.on('connection', (socket: Socket) => {
    const user = socket.data.user as TokenPayload
    console.log(`[WS] ${user.username} connected`)

    socket.join(`user:${user.userId}`)

    socket.on('join:inspection', (inspectionId: string) => {
      socket.join(`inspection:${inspectionId}`)
    })

    socket.on('leave:inspection', (inspectionId: string) => {
      socket.leave(`inspection:${inspectionId}`)
    })

    socket.on('join:scene', () => {
      socket.join('scene')
    })

    socket.on('join:emergency', (emergencyId: string) => {
      socket.join(`emergency:${emergencyId}`)
    })

    socket.on('leave:emergency', (emergencyId: string) => {
      socket.leave(`emergency:${emergencyId}`)
    })

    socket.on('annotation:editing', (data: { annotationId: string; position?: unknown }) => {
      socket.to('scene').emit('annotation:editing', {
        ...data,
        userId: user.userId,
        username: user.username
      })
    })

    socket.on('disconnect', () => {
      console.log(`[WS] ${user.username} disconnected`)
    })
  })
}
