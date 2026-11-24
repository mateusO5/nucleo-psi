import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import morgan from 'morgan'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middlewares/error-handler.js'
import { createAuthRouter } from './routes/auth.js'
import { createAppointmentsRouter } from './routes/appointments.js'
import { createAttendantDashboardRouter } from './routes/attendant-dashboard.js'
import { createAuditRouter } from './routes/audit.js'
import { createDashboardRouter } from './routes/dashboard.js'
import { createPsychologistDashboardRouter } from './routes/psychologist-dashboard.js'
import { createPatientsRouter } from './routes/patients.js'
import { createPsychologistsRouter } from './routes/psychologists.js'
import { createUsersRouter } from './routes/users.js'

export function createApp() {
  const app = express()

  app.use(helmet())
  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }))
  app.use(express.json({ limit: '1mb' }))
  app.use(cookieParser())
  if (env.NODE_ENV !== 'test') app.use(morgan('dev'))

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/auth', createAuthRouter())
  app.use('/appointments', createAppointmentsRouter())
  app.use('/audit', createAuditRouter())
  app.use('/attendant-dashboard', createAttendantDashboardRouter())
  app.use('/users', createUsersRouter())
  app.use('/psychologists', createPsychologistsRouter())
  app.use('/patients', createPatientsRouter())
  app.use('/dashboard', createDashboardRouter())
  app.use('/psychologist-dashboard', createPsychologistDashboardRouter())

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
