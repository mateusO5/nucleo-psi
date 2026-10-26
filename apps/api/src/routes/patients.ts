import { Router } from 'express'
import type { Prisma } from '@prisma/client'
import { z } from 'zod'
import { audit } from '../lib/audit.js'
import { prisma } from '../lib/prisma.js'
import { requireAuth } from '../middlewares/auth.js'
import { HttpError } from '../middlewares/error-handler.js'

const idSchema = z.coerce.number().int().positive()
const statusSchema = z.enum(['ATIVO', 'INATIVO'])
const patientFields = {
  id: true,
  name: true,
  email: true,
  phone: true,
  birthDate: true,
  status: true,
  psychologistId: true,
  createdAt: true,
  psychologist: {
    select: {
      id: true,
      crp: true,
      user: { select: { id: true, name: true, email: true } },
    },
  },
} as const
const patientFieldsSchema = z.object({
  name: z.string().trim().min(1),
  email: z.union([z.string().trim().toLowerCase().email(), z.literal('')]).optional(),
  phone: z.string().trim().optional(),
  birthDate: z.union([z.string().date(), z.literal('')]).optional(),
})
const createSchema = patientFieldsSchema.extend({
  psychologistId: z.coerce.number().int().positive(),
})
const adminUpdateSchema = patientFieldsSchema.partial().extend({
  psychologistId: z.coerce.number().int().positive().optional(),
  status: statusSchema.optional(),
})
const psychologistUpdateSchema = patientFieldsSchema.partial()
const listSchema = z.object({
  search: z.string().trim().optional(),
  status: statusSchema.optional(),
  psychologistId: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
})

function patientData(data: Partial<z.infer<typeof patientFieldsSchema>>) {
  const { birthDate, email, phone, ...rest } = data
  return {
    ...rest,
    ...(email !== undefined && { email: email || null }),
    ...(phone !== undefined && { phone: phone || null }),
    ...(birthDate !== undefined && { birthDate: birthDate ? new Date(`${birthDate}T00:00:00.000Z`) : null }),
  }
}

export function createPatientsRouter() {
  const router = Router()
  router.use(requireAuth)

  router.get('/', async (req, res) => {
    const { search, status, psychologistId, page, pageSize } = listSchema.parse(req.query)
    const where: Prisma.PatientWhereInput = {
      ...(status && { status }),
      ...(req.user!.role === 'PSICOLOGO'
        ? { psychologist: { userId: req.user!.id } }
        : psychologistId && { psychologistId }),
      ...(search && {
        OR: [
          { name: { contains: search } },
          { email: { contains: search } },
          { phone: { contains: search } },
        ],
      }),
    }
    const [items, total] = await Promise.all([
      prisma.patient.findMany({
        where,
        select: patientFields,
        orderBy: { name: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.patient.count({ where }),
    ])
    res.json({ items, total, page, pageSize })
  })

  router.get('/:id', async (req, res) => {
    const id = idSchema.parse(req.params.id)
    const patient = await prisma.patient.findFirst({
      where: {
        id,
        ...(req.user!.role === 'PSICOLOGO' && { psychologist: { userId: req.user!.id } }),
      },
      select: patientFields,
    })
    if (!patient) throw new HttpError(404, 'NOT_FOUND', 'Paciente não encontrado')
    res.json({ patient })
  })

  router.post('/', async (req, res) => {
    if (req.user!.role === 'PSICOLOGO') {
      throw new HttpError(403, 'FORBIDDEN', 'Sem permissão para cadastrar pacientes')
    }
    const data = createSchema.parse(req.body)
    const psychologist = await prisma.psychologist.findUnique({ where: { id: data.psychologistId } })
    if (!psychologist) throw new HttpError(404, 'PSYCHOLOGIST_NOT_FOUND', 'Psicólogo não encontrado')
    const patient = await prisma.patient.create({
      data: {
        ...patientData(data),
        name: data.name,
        psychologistId: data.psychologistId,
      },
      select: patientFields,
    })
    await audit({
      userId: req.user!.id,
      action: 'PATIENT_CREATE',
      entity: 'Patient',
      entityId: patient.id,
      details: { psychologistId: patient.psychologistId },
    })
    res.status(201).json({ patient })
  })

  router.patch('/:id', async (req, res) => {
    const id = idSchema.parse(req.params.id)
    const isPsychologist = req.user!.role === 'PSICOLOGO'
    const current = await prisma.patient.findFirst({
      where: {
        id,
        ...(isPsychologist && { psychologist: { userId: req.user!.id } }),
      },
    })
    if (!current) throw new HttpError(404, 'NOT_FOUND', 'Paciente não encontrado')
    const changes: z.infer<typeof adminUpdateSchema> = isPsychologist
      ? psychologistUpdateSchema.parse(req.body)
      : adminUpdateSchema.parse(req.body)
    if (Object.keys(changes).length === 0) {
      throw new HttpError(400, 'EMPTY_UPDATE', 'Informe ao menos um campo para atualizar')
    }
    if (!isPsychologist && changes.psychologistId) {
      const psychologist = await prisma.psychologist.findUnique({ where: { id: changes.psychologistId } })
      if (!psychologist) throw new HttpError(404, 'PSYCHOLOGIST_NOT_FOUND', 'Psicólogo não encontrado')
    }
    const { status, psychologistId, ...fields } = changes
    const patient = await prisma.patient.update({
      where: { id },
      data: {
        ...patientData(fields),
        ...(status && { status }),
        ...(psychologistId && { psychologistId }),
      },
      select: patientFields,
    })
    await audit({
      userId: req.user!.id,
      action: 'PATIENT_UPDATE',
      entity: 'Patient',
      entityId: patient.id,
      details: { changedFields: Object.keys(changes) },
    })
    res.json({ patient })
  })

  return router
}
