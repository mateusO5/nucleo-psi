import { Router } from 'express'
import type { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma.js'
import { requireAuth, requireRole } from '../middlewares/auth.js'

const relevantAuditActions = [
  'PATIENT_CREATE',
  'PATIENT_UPDATE',
  'USER_CREATE',
  'USER_UPDATE',
  'PSYCHOLOGIST_CREATE',
  'PSYCHOLOGIST_UPDATE',
  'APPOINTMENT_CREATE',
  'APPOINTMENT_UPDATE',
  'APPOINTMENT_CANCEL',
  'APPOINTMENT_STATUS',
]

function activityDescription(action: string, details: Prisma.JsonValue | null) {
  if (action === 'APPOINTMENT_STATUS' && details && typeof details === 'object' && !Array.isArray(details)) {
    if ('to' in details && details.to === 'CONFIRMADO') return 'Atendimento confirmado'
    if ('to' in details && details.to === 'REALIZADO') return 'Atendimento realizado'
    if ('to' in details && details.to === 'FALTOU') return 'Atendimento marcado como falta'
  }

  const descriptions: Record<string, string> = {
    PATIENT_CREATE: 'Novo paciente cadastrado',
    PATIENT_UPDATE: 'Cadastro de paciente atualizado',
    USER_CREATE: 'Novo usuário cadastrado',
    USER_UPDATE: 'Cadastro de usuário atualizado',
    PSYCHOLOGIST_CREATE: 'Novo psicólogo cadastrado',
    PSYCHOLOGIST_UPDATE: 'Cadastro de psicólogo atualizado',
    APPOINTMENT_CREATE: 'Novo atendimento agendado',
    APPOINTMENT_UPDATE: 'Agendamento atualizado',
    APPOINTMENT_CANCEL: 'Atendimento cancelado',
    APPOINTMENT_STATUS: 'Status do atendimento atualizado',
  }

  return descriptions[action] ?? 'Atividade administrativa atualizada'
}

function activityCategory(action: string): 'user' | 'patient' | 'psychologist' | 'appointment' {
  if (action.startsWith('PATIENT_')) return 'patient'
  if (action.startsWith('PSYCHOLOGIST_')) return 'psychologist'
  if (action.startsWith('APPOINTMENT_')) return 'appointment'
  return 'user'
}

export function createDashboardRouter() {
  const router = Router()
  router.use(requireAuth, requireRole('ADMIN'))

  router.get('/', async (_req, res) => {
    const now = new Date()
    const startOfDay = new Date(now)
    startOfDay.setHours(0, 0, 0, 0)
    const endOfDay = new Date(startOfDay)
    endOfDay.setDate(endOfDay.getDate() + 1)

    const [usersByStatus, activePatients, appointmentsToday, pendingConfirmation, todayAppointments, recentActivities] = await Promise.all([
      prisma.user.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.patient.count({ where: { status: 'ATIVO' } }),
      prisma.appointment.count({
        where: { startsAt: { gte: startOfDay, lt: endOfDay }, status: { not: 'CANCELADO' } },
      }),
      prisma.appointment.count({ where: { status: 'AGENDADO', startsAt: { gte: now } } }),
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
        take: 5,
      }),
      prisma.auditLog.findMany({
        where: { action: { in: relevantAuditActions } },
        select: {
          id: true,
          action: true,
          details: true,
          createdAt: true,
          user: { select: { name: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 5,
      }),
    ])

    const users = { ATIVO: 0, INATIVO: 0, BLOQUEADO: 0 }
    for (const row of usersByStatus) users[row.status] = row._count._all

    res.json({
      users,
      activePatients,
      appointmentsToday,
      pendingConfirmation,
      todayAppointments,
      recentActivities: recentActivities.map((activity) => ({
        id: activity.id,
        description: activityDescription(activity.action, activity.details),
        category: activityCategory(activity.action),
        createdAt: activity.createdAt,
        user: activity.user,
      })),
    })
  })

  return router
}
