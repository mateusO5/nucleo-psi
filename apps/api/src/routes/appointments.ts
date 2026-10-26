import { Router } from 'express'
import type { AppointmentStatus, Prisma } from '@prisma/client'
import { z } from 'zod'
import { audit } from '../lib/audit.js'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middlewares/auth.js'
import { HttpError } from '../middlewares/error-handler.js'

const idSchema = z.coerce.number().int().positive()
const appointmentStatuses = ['AGENDADO', 'CONFIRMADO', 'CANCELADO', 'REALIZADO', 'FALTOU'] as const
const statusSchema = z.enum(appointmentStatuses)
const listSchema = z.object({
  from: z.string().datetime({ offset: true }),
  to: z.string().datetime({ offset: true }),
  psychologistId: idSchema.optional(),
  patientId: idSchema.optional(),
  status: statusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
}).refine(({ from, to }) => new Date(from) < new Date(to), {
  message: 'A data inicial deve ser anterior à data final',
})
const appointmentFields = {
  id: true,
  patientId: true,
  psychologistId: true,
  startsAt: true,
  endsAt: true,
  status: true,
  notes: true,
  confirmedById: true,
  confirmedAt: true,
  patient: {
    select: {
      id: true,
      name: true,
      status: true,
      psychologistId: true,
    },
  },
  psychologist: {
    select: {
      id: true,
      crp: true,
      user: { select: { id: true, name: true, email: true } },
    },
  },
} as const
const appointmentFieldsSchema = z.object({
  patientId: idSchema,
  psychologistId: idSchema,
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  notes: z.string().trim().max(5000).nullable().optional(),
})
const appointmentInput = appointmentFieldsSchema.refine(({ startsAt, endsAt }) => new Date(startsAt) < new Date(endsAt), {
  message: 'O término deve ser posterior ao início',
})
const appointmentUpdate = appointmentFieldsSchema.partial().refine((changes) => Object.keys(changes).length > 0, {
  message: 'Informe ao menos um campo para atualizar',
}).refine(({ startsAt, endsAt }) => !startsAt || !endsAt || new Date(startsAt) < new Date(endsAt), {
  message: 'O término deve ser posterior ao início',
})
const transitionSchema = z.object({ status: z.enum(['CONFIRMADO', 'CANCELADO', 'REALIZADO', 'FALTOU']) })

function asDateTime(value: string) {
  return new Date(value)
}

async function assertAvailable(
  psychologistId: number,
  startsAt: Date,
  endsAt: Date,
  excludeId?: number,
) {
  const conflict = await prisma.appointment.findFirst({
    where: {
      psychologistId,
      status: { not: 'CANCELADO' },
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
      ...(excludeId && { id: { not: excludeId } }),
    },
    select: { id: true },
  })
  if (conflict) throw new HttpError(409, 'APPOINTMENT_CONFLICT', 'O psicólogo já possui um atendimento nesse horário')
}

async function assertPatientAndPsychologist(patientId: number, psychologistId: number) {
  const patient = await prisma.patient.findUnique({
    where: { id: patientId },
    select: { id: true, status: true, psychologistId: true },
  })
  if (!patient) throw new HttpError(404, 'PATIENT_NOT_FOUND', 'Paciente não encontrado')
  if (patient.status !== 'ATIVO') {
    throw new HttpError(409, 'PATIENT_INACTIVE', 'Paciente inativo não pode receber novos agendamentos')
  }
  if (patient.psychologistId !== psychologistId) {
    throw new HttpError(409, 'PATIENT_PSYCHOLOGIST_MISMATCH', 'O paciente não está vinculado a esse psicólogo')
  }
  const psychologist = await prisma.psychologist.findUnique({ where: { id: psychologistId }, select: { id: true } })
  if (!psychologist) throw new HttpError(404, 'PSYCHOLOGIST_NOT_FOUND', 'Psicólogo não encontrado')
}

function appointmentWhere(
  role: string,
  userId: number,
  filters: z.infer<typeof listSchema>,
): Prisma.AppointmentWhereInput {
  return {
    startsAt: { gte: asDateTime(filters.from), lt: asDateTime(filters.to) },
    ...(filters.patientId && { patientId: filters.patientId }),
    ...(filters.status && { status: filters.status }),
    ...(role === 'PSICOLOGO'
      ? { psychologist: { userId } }
      : filters.psychologistId && { psychologistId: filters.psychologistId }),
  }
}

async function auditAppointment(
  userId: number,
  action: string,
  appointmentId: number,
  details?: Prisma.InputJsonValue,
) {
  await audit({ userId, action, entity: 'Appointment', entityId: appointmentId, details })
}

export function createAppointmentsRouter() {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const filters = listSchema.parse(req.query)
    const where = appointmentWhere(req.user!.role, req.user!.id, filters)
    const [items, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        select: appointmentFields,
        orderBy: { startsAt: 'asc' },
        skip: (filters.page - 1) * filters.pageSize,
        take: filters.pageSize,
      }),
      prisma.appointment.count({ where }),
    ])
    res.json({ items, total, page: filters.page, pageSize: filters.pageSize })
  })

  router.get('/:id', async (req, res) => {
    const appointment = await prisma.appointment.findFirst({
      where: {
        id: idSchema.parse(req.params.id),
        ...(req.user!.role === 'PSICOLOGO' && { psychologist: { userId: req.user!.id } }),
      },
      select: appointmentFields,
    })
    if (!appointment) throw new HttpError(404, 'NOT_FOUND', 'Atendimento não encontrado')
    res.json({ appointment })
  })

  router.post('/', async (req, res) => {
    if (req.user!.role === 'PSICOLOGO') {
      throw new HttpError(403, 'FORBIDDEN', 'Psicólogos não podem criar agendamentos')
    }
    const input = appointmentInput.parse(req.body)
    const startsAt = asDateTime(input.startsAt)
    const endsAt = asDateTime(input.endsAt)
    await assertPatientAndPsychologist(input.patientId, input.psychologistId)
    await assertAvailable(input.psychologistId, startsAt, endsAt)

    const appointment = await prisma.appointment.create({
      data: {
        ...input,
        startsAt,
        endsAt,
        notes: input.notes || null,
      },
      select: appointmentFields,
    })
    await auditAppointment(req.user!.id, 'APPOINTMENT_CREATE', appointment.id, {
      patientId: appointment.patientId,
      psychologistId: appointment.psychologistId,
      startsAt: appointment.startsAt.toISOString(),
      endsAt: appointment.endsAt.toISOString(),
    })
    res.status(201).json({ appointment })
  })

  router.patch('/:id', async (req, res) => {
    if (req.user!.role === 'PSICOLOGO') {
      throw new HttpError(403, 'FORBIDDEN', 'Use as ações de atendimento na sua agenda')
    }
    const id = idSchema.parse(req.params.id)
    const changes = appointmentUpdate.parse(req.body)
    const current = await prisma.appointment.findUnique({ where: { id } })
    if (!current) throw new HttpError(404, 'NOT_FOUND', 'Atendimento não encontrado')
    if (current.status !== 'AGENDADO') {
      throw new HttpError(409, 'INVALID_TRANSITION', 'Somente atendimentos agendados podem ser alterados')
    }

    const patientId = changes.patientId ?? current.patientId
    const psychologistId = changes.psychologistId ?? current.psychologistId
    const startsAt = changes.startsAt ? asDateTime(changes.startsAt) : current.startsAt
    const endsAt = changes.endsAt ? asDateTime(changes.endsAt) : current.endsAt
    if (startsAt >= endsAt) throw new HttpError(400, 'INVALID_TIME_RANGE', 'O término deve ser posterior ao início')
    await assertPatientAndPsychologist(patientId, psychologistId)
    await assertAvailable(psychologistId, startsAt, endsAt, id)

    const appointment = await prisma.appointment.update({
      where: { id },
      data: {
        patientId,
        psychologistId,
        startsAt,
        endsAt,
        ...(changes.notes !== undefined && { notes: changes.notes || null }),
      },
      select: appointmentFields,
    })
    await auditAppointment(req.user!.id, 'APPOINTMENT_UPDATE', id, {
      changedFields: Object.keys(changes),
    })
    res.json({ appointment })
  })

  router.post('/:id/status', async (req, res) => {
    const id = idSchema.parse(req.params.id)
    const { status } = transitionSchema.parse(req.body)
    const isPsychologist = req.user!.role === 'PSICOLOGO'
    if (!isPsychologist && status !== 'CANCELADO') {
      throw new HttpError(403, 'FORBIDDEN', 'Somente o psicólogo responsável pode atualizar o atendimento')
    }
    const current = await prisma.appointment.findFirst({
      where: {
        id,
        ...(isPsychologist && { psychologist: { userId: req.user!.id } }),
      },
    })
    if (!current) throw new HttpError(404, 'NOT_FOUND', 'Atendimento não encontrado')

    const validTransitions: Record<AppointmentStatus, AppointmentStatus[]> = {
      AGENDADO: ['CONFIRMADO', 'CANCELADO'],
      CONFIRMADO: ['REALIZADO', 'FALTOU', 'CANCELADO'],
      CANCELADO: [],
      REALIZADO: [],
      FALTOU: [],
    }
    if (!validTransitions[current.status].includes(status)) {
      throw new HttpError(409, 'INVALID_TRANSITION', `Não é possível alterar de ${current.status} para ${status}`)
    }
    const confirmed = status === 'CONFIRMADO'
    const appointment = await prisma.appointment.update({
      where: { id },
      data: {
        status,
        ...(confirmed && { confirmedById: req.user!.id, confirmedAt: new Date() }),
      },
      select: appointmentFields,
    })
    await auditAppointment(req.user!.id, status === 'CANCELADO' ? 'APPOINTMENT_CANCEL' : 'APPOINTMENT_STATUS', id, {
      from: current.status,
      to: status,
    })
    res.json({ appointment })
  })

  return router
}
