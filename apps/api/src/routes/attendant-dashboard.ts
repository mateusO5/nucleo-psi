import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { requireAuth, requireRole } from '../middlewares/auth.js'

export function createAttendantDashboardRouter() {
  const router = Router()
  router.use(requireAuth, requireRole('ATENDENTE'))

  router.get('/', async (_req, res) => {
    const now = new Date()
    const startOfDay = new Date(now)
    startOfDay.setHours(0, 0, 0, 0)
    const endOfDay = new Date(startOfDay)
    endOfDay.setDate(endOfDay.getDate() + 1)

    const [activePatients, activePsychologists, appointmentsToday, pendingConfirmation, todayAppointments] = await Promise.all([
      prisma.patient.count({ where: { status: 'ATIVO' } }),
      prisma.psychologist.count({ where: { user: { status: 'ATIVO' } } }),
      prisma.appointment.count({
        where: {
          startsAt: { gte: startOfDay, lt: endOfDay },
          status: { not: 'CANCELADO' },
        },
      }),
      prisma.appointment.count({
        where: { status: 'AGENDADO', startsAt: { gte: now } },
      }),
      prisma.appointment.findMany({
        where: { startsAt: { gte: startOfDay, lt: endOfDay } },
        select: {
          id: true,
          startsAt: true,
          status: true,
          patient: { select: { name: true } },
          psychologist: { select: { user: { select: { name: true } } } },
        },
        orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        take: 6,
      }),
    ])

    res.json({
      activePatients,
      activePsychologists,
      appointmentsToday,
      pendingConfirmation,
      todayAppointments,
    })
  })

  return router
}
