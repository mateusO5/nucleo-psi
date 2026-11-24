import { Router } from 'express'
import { prisma } from '../lib/prisma.js'
import { HttpError } from '../middlewares/error-handler.js'
import { requireAuth, requireRole } from '../middlewares/auth.js'

const appointmentDashboardFields = {
  id: true,
  startsAt: true,
  endsAt: true,
  status: true,
  patient: { select: { name: true } },
} as const

export function createPsychologistDashboardRouter() {
  const router = Router()
  router.use(requireAuth, requireRole('PSICOLOGO'))

  router.get('/', async (req, res) => {
    const psychologist = await prisma.psychologist.findUnique({
      where: { userId: req.user!.id },
      select: { id: true },
    })
    if (!psychologist) throw new HttpError(404, 'PSYCHOLOGIST_NOT_FOUND', 'Perfil de psicólogo não encontrado')

    const now = new Date()
    const startOfDay = new Date(now)
    startOfDay.setHours(0, 0, 0, 0)
    const endOfDay = new Date(startOfDay)
    endOfDay.setDate(endOfDay.getDate() + 1)
    const nextSevenDays = new Date(now)
    nextSevenDays.setDate(nextSevenDays.getDate() + 7)
    const psychologistScope = { psychologistId: psychologist.id }

    const [
      activePatients,
      appointmentsToday,
      pendingConfirmation,
      appointmentsNextSevenDays,
      todayAppointments,
      pendingAppointments,
      upcomingAppointments,
    ] = await Promise.all([
      prisma.patient.count({ where: { ...psychologistScope, status: 'ATIVO' } }),
      prisma.appointment.count({
        where: {
          ...psychologistScope,
          startsAt: { gte: startOfDay, lt: endOfDay },
          status: { not: 'CANCELADO' },
        },
      }),
      prisma.appointment.count({
        where: { ...psychologistScope, status: 'AGENDADO', startsAt: { gte: now } },
      }),
      prisma.appointment.count({
        where: {
          ...psychologistScope,
          startsAt: { gte: now, lt: nextSevenDays },
          status: { not: 'CANCELADO' },
        },
      }),
      prisma.appointment.findMany({
        where: { ...psychologistScope, startsAt: { gte: startOfDay, lt: endOfDay } },
        select: appointmentDashboardFields,
        orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        take: 5,
      }),
      prisma.appointment.findMany({
        where: { ...psychologistScope, status: 'AGENDADO', startsAt: { gte: now } },
        select: appointmentDashboardFields,
        orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        take: 5,
      }),
      prisma.appointment.findMany({
        where: {
          ...psychologistScope,
          startsAt: { gte: now },
          status: { not: 'CANCELADO' },
        },
        select: appointmentDashboardFields,
        orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
        take: 5,
      }),
    ])

    res.json({
      activePatients,
      appointmentsToday,
      pendingConfirmation,
      appointmentsNextSevenDays,
      todayAppointments,
      pendingAppointments,
      upcomingAppointments,
    })
  })

  return router
}
