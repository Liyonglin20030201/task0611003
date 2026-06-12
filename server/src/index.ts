import express from 'express'
import { createServer } from 'http'
import { Server as SocketServer } from 'socket.io'
import cors from 'cors'
import helmet from 'helmet'
import compression from 'compression'
import config from './config/index.js'
import { setIO } from './config/socket.js'
import { performanceMiddleware } from './middleware/performance.js'
import { errorHandler } from './middleware/errorHandler.js'
import { authRouter } from './routes/auth.js'
import { pipelineRouter } from './routes/pipelines.js'
import { sensorRouter } from './routes/sensors.js'
import { alertRouter } from './routes/alerts.js'
import { inspectionRouter } from './routes/inspections.js'
import { annotationRouter } from './routes/annotations.js'
import { importRouter } from './routes/import.js'
import { exportRouter } from './routes/export.js'
import { adminRouter } from './routes/admin.js'
import { performanceRouter } from './routes/performance.js'
import { snapshotRouter } from './routes/snapshots.js'
import { emergencyRouter } from './routes/emergency.js'
import { disposalRouter } from './routes/disposal.js'
import { mobileInspectionRouter } from './routes/mobileInspection.js'
import { eventReportRouter } from './routes/eventReport.js'
import { setupWebSocket } from './websocket/handler.js'

const app = express()
const httpServer = createServer(app)
const io = new SocketServer(httpServer, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
})

setIO(io)

app.use(cors())
app.use(helmet({ contentSecurityPolicy: false }))
app.use(compression())
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))
app.use(performanceMiddleware)

app.use('/api/auth', authRouter)
app.use('/api/pipelines', pipelineRouter)
app.use('/api/sensors', sensorRouter)
app.use('/api/alerts', alertRouter)
app.use('/api/inspections', inspectionRouter)
app.use('/api/annotations', annotationRouter)
app.use('/api/import', importRouter)
app.use('/api/export', exportRouter)
app.use('/api/admin', adminRouter)
app.use('/api/performance', performanceRouter)
app.use('/api/snapshots', snapshotRouter)
app.use('/api/emergencies', emergencyRouter)
app.use('/api/disposal', disposalRouter)
app.use('/api/mobile-inspections', mobileInspectionRouter)
app.use('/api/event-reports', eventReportRouter)

app.use(errorHandler)

setupWebSocket(io)

httpServer.listen(config.port, () => {
  console.log(`[Server] Running on http://localhost:${config.port}`)
})
