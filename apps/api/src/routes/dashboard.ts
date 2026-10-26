import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth, requireRole } from '../middlewares/auth.js'

export function createDashboardRouter() {
  const router = Router()
  router.use(requireAuth, requireRole('ADMIN'))

  router.get('/', async (_req, res) => {
    const now = new Date()
    const startOfDay = new Date(now)
    startOfDay.setHours(0, 0, 0, 0)
    const endOfDay = new Date(startOfDay)
    endOfDay.setDate(endOfDay.getDate() + 1)

    const [usersByStatus, activePatients, appointmentsToday, pendingConfirmation] = await Promise.all([
      prisma.user.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.patient.count({ where: { status: 'ATIVO' } }),
      prisma.appointment.count({
        where: { startsAt: { gte: startOfDay, lt: endOfDay }, status: { not: 'CANCELADO' } },
      }),
      prisma.appointment.count({ where: { status: 'AGENDADO', startsAt: { gte: now } } }),
    ])

    const users = { ATIVO: 0, INATIVO: 0, BLOQUEADO: 0 }
    for (const row of usersByStatus) users[row.status] = row._count._all

    res.json({ users, activePatients, appointmentsToday, pendingConfirmation })
  })

  return router
}
