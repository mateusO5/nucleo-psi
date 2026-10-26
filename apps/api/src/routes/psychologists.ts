import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import type { Prisma } from '@prisma/client'
import { audit } from '../lib/audit.js'
import { prisma } from '../lib/prisma.js'
import { requireAuth, requireRole } from '../middlewares/auth.js'
import { HttpError } from '../middlewares/error-handler.js'

const idSchema = z.coerce.number().int().positive()
const profileSchema = z.object({
  name: z.string().trim().min(1).optional(),
  email: z.string().trim().toLowerCase().email().optional(),
  crp: z.string().trim().min(1).optional(),
  specialty: z.string().trim().nullable().optional(),
  phone: z.string().trim().nullable().optional(),
  bio: z.string().trim().nullable().optional(),
})
const createSchema = profileSchema.extend({
  name: z.string().trim().min(1),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8),
  crp: z.string().trim().min(1),
})
const listSchema = z.object({
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
})

const psychologistFields = {
  id: true,
  userId: true,
  crp: true,
  specialty: true,
  phone: true,
  bio: true,
  user: { select: { id: true, name: true, email: true, status: true } },
} as const

async function assertUnique(email?: string, crp?: string, excludeUserId?: number) {
  if (email && await prisma.user.findFirst({ where: { email, ...(excludeUserId && { id: { not: excludeUserId } }) } })) {
    throw new HttpError(409, 'EMAIL_IN_USE', 'E-mail já cadastrado')
  }
  if (crp && await prisma.psychologist.findFirst({ where: { crp, ...(excludeUserId && { userId: { not: excludeUserId } }) } })) {
    throw new HttpError(409, 'CRP_IN_USE', 'CRP já cadastrado')
  }
}

async function updateProfile(userId: number, changes: z.infer<typeof profileSchema>) {
  const { name, email, crp, ...profile } = changes
  await assertUnique(email, crp, userId)

  const psychologist = await prisma.$transaction(async (tx) => {
    if (name || email) {
      await tx.user.update({
        where: { id: userId },
        data: { ...(name && { name }), ...(email && { email }) },
      })
    }
    return tx.psychologist.update({
      where: { userId },
      data: { ...profile, ...(crp && { crp }) },
      select: psychologistFields,
    })
  })
  return psychologist
}

export function createPsychologistsRouter() {
  const router = Router()
  router.use(requireAuth)

  router.get('/me', requireRole('PSICOLOGO'), async (req, res) => {
    const psychologist = await prisma.psychologist.findUnique({
      where: { userId: req.user!.id },
      select: psychologistFields,
    })
    if (!psychologist) throw new HttpError(404, 'NOT_FOUND', 'Perfil de psicólogo não encontrado')
    res.json({ psychologist })
  })

  router.patch('/me', requireRole('PSICOLOGO'), async (req, res) => {
    const changes = profileSchema.parse(req.body)
    if (Object.keys(changes).length === 0) {
      throw new HttpError(400, 'EMPTY_UPDATE', 'Informe ao menos um campo para atualizar')
    }
    const psychologist = await updateProfile(req.user!.id, changes)
    await audit({
      userId: req.user!.id,
      action: 'PSYCHOLOGIST_UPDATE',
      entity: 'Psychologist',
      entityId: psychologist.id,
      details: { changedFields: Object.keys(changes) },
    })
    res.json({ psychologist })
  })

  router.get('/', requireRole('ADMIN', 'ATENDENTE'), async (req, res) => {
    const { search, page, pageSize } = listSchema.parse(req.query)
    const where: Prisma.PsychologistWhereInput = search
      ? {
          OR: [
            { crp: { contains: search } },
            { specialty: { contains: search } },
            { user: { name: { contains: search } } },
            { user: { email: { contains: search } } },
          ],
        }
      : {}
    const [items, total] = await Promise.all([
      prisma.psychologist.findMany({
        where,
        select: psychologistFields,
        orderBy: { user: { name: 'asc' } },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.psychologist.count({ where }),
    ])
    res.json({ items, total, page, pageSize })
  })

  router.get('/:id', requireRole('ADMIN', 'ATENDENTE'), async (req, res) => {
    const psychologist = await prisma.psychologist.findUnique({
      where: { id: idSchema.parse(req.params.id) },
      select: psychologistFields,
    })
    if (!psychologist) throw new HttpError(404, 'NOT_FOUND', 'Psicólogo não encontrado')
    res.json({ psychologist })
  })

  router.post('/', requireRole('ADMIN'), async (req, res) => {
    const { password, name, email, crp, specialty, phone, bio } = createSchema.parse(req.body)
    await assertUnique(email, crp)
    const psychologist = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, email, role: 'PSICOLOGO', passwordHash: await bcrypt.hash(password, 10) },
      })
      return tx.psychologist.create({
        data: { userId: user.id, crp, specialty, phone, bio },
        select: psychologistFields,
      })
    })
    await audit({
      userId: req.user!.id,
      action: 'PSYCHOLOGIST_CREATE',
      entity: 'Psychologist',
      entityId: psychologist.id,
      details: { role: 'PSICOLOGO' },
    })
    res.status(201).json({ psychologist })
  })

  router.patch('/:id', requireRole('ADMIN'), async (req, res) => {
    const id = idSchema.parse(req.params.id)
    const current = await prisma.psychologist.findUnique({ where: { id }, select: { userId: true } })
    if (!current) throw new HttpError(404, 'NOT_FOUND', 'Psicólogo não encontrado')
    const changes = profileSchema.parse(req.body)
    if (Object.keys(changes).length === 0) {
      throw new HttpError(400, 'EMPTY_UPDATE', 'Informe ao menos um campo para atualizar')
    }
    const psychologist = await updateProfile(current.userId, changes)
    await audit({
      userId: req.user!.id,
      action: 'PSYCHOLOGIST_UPDATE',
      entity: 'Psychologist',
      entityId: psychologist.id,
      details: { changedFields: Object.keys(changes) },
    })
    res.json({ psychologist })
  })

  return router
}
