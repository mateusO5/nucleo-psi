import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import type { Prisma, User } from '@prisma/client'
import { audit } from '../lib/audit.js'
import { prisma } from '../lib/prisma.js'
import { requireAuth, requireRole } from '../middlewares/auth.js'
import { HttpError } from '../middlewares/error-handler.js'

const roleSchema = z.enum(['ADMIN', 'PSICOLOGO', 'ATENDENTE'])
const statusSchema = z.enum(['ATIVO', 'INATIVO', 'BLOQUEADO'])

const listSchema = z.object({
  search: z.string().trim().optional(),
  role: roleSchema.optional(),
  status: statusSchema.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
})

const createSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8),
  role: roleSchema,
})

const updateSchema = createSchema.extend({ status: statusSchema }).partial()

const idSchema = z.coerce.number().int().positive()

const publicFields = { id: true, name: true, email: true, role: true, status: true, createdAt: true } as const

// Sempre deve restar ao menos um administrador ativo.
async function assertNotLastAdmin(user: User, changes: z.infer<typeof updateSchema>) {
  const isActiveAdmin = user.role === 'ADMIN' && user.status === 'ATIVO'
  const staysActiveAdmin = (changes.role ?? user.role) === 'ADMIN' && (changes.status ?? user.status) === 'ATIVO'
  if (!isActiveAdmin || staysActiveAdmin) return

  const otherAdmins = await prisma.user.count({
    where: { role: 'ADMIN', status: 'ATIVO', id: { not: user.id } },
  })
  if (otherAdmins === 0) {
    throw new HttpError(409, 'LAST_ADMIN', 'Deve existir ao menos um administrador ativo')
  }
}

async function assertEmailAvailable(email: string) {
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new HttpError(409, 'EMAIL_IN_USE', 'E-mail já cadastrado')
  }
}

export function createUsersRouter() {
  const router = Router()
  router.use(requireAuth, requireRole('ADMIN'))

  router.get('/', async (req, res) => {
    const { search, role, status, page, pageSize } = listSchema.parse(req.query)

    const where: Prisma.UserWhereInput = {
      ...(role && { role }),
      ...(status && { status }),
      ...(search && { OR: [{ name: { contains: search } }, { email: { contains: search } }] }),
    }

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: publicFields,
        orderBy: { name: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      prisma.user.count({ where }),
    ])

    res.json({ items, total, page, pageSize })
  })

  router.get('/:id', async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: idSchema.parse(req.params.id) }, select: publicFields })
    if (!user) throw new HttpError(404, 'NOT_FOUND', 'Usuário não encontrado')
    res.json({ user })
  })

  router.post('/', async (req, res) => {
    const { password, ...data } = createSchema.parse(req.body)
    if (data.role === 'PSICOLOGO') {
      throw new HttpError(409, 'PSYCHOLOGIST_PROFILE_REQUIRED', 'Cadastre o psicólogo pela tela de Psicólogos')
    }
    await assertEmailAvailable(data.email)

    const user = await prisma.user.create({
      data: { ...data, passwordHash: await bcrypt.hash(password, 10) },
      select: publicFields,
    })

    await audit({
      userId: req.user!.id,
      action: 'USER_CREATE',
      entity: 'User',
      entityId: user.id,
      details: { role: user.role },
    })
    res.status(201).json({ user })
  })

  router.patch('/:id', async (req, res) => {
    const id = idSchema.parse(req.params.id)
    const { password, ...changes } = updateSchema.parse(req.body)
    if (Object.keys(changes).length === 0 && !password) {
      throw new HttpError(400, 'EMPTY_UPDATE', 'Informe ao menos um campo para atualizar')
    }

    const current = await prisma.user.findUnique({ where: { id } })
    if (!current) throw new HttpError(404, 'NOT_FOUND', 'Usuário não encontrado')

    await assertNotLastAdmin(current, changes)
    if (current.role === 'PSICOLOGO' && changes.role && changes.role !== 'PSICOLOGO') {
      throw new HttpError(409, 'PSYCHOLOGIST_ROLE_LOCKED', 'Altere o perfil do psicólogo pela gestão de psicólogos')
    }
    if (changes.role === 'PSICOLOGO' && current.role !== 'PSICOLOGO') {
      const psychologist = await prisma.psychologist.findUnique({ where: { userId: id } })
      if (!psychologist) {
        throw new HttpError(409, 'PSYCHOLOGIST_PROFILE_REQUIRED', 'Cadastre o psicólogo pela tela de Psicólogos')
      }
    }
    if (changes.email && changes.email !== current.email) await assertEmailAvailable(changes.email)

    const user = await prisma.user.update({
      where: { id },
      data: { ...changes, ...(password && { passwordHash: await bcrypt.hash(password, 10) }) },
      select: publicFields,
    })

    await audit({
      userId: req.user!.id,
      action: 'USER_UPDATE',
      entity: 'User',
      entityId: id,
      details: {
        changedFields: Object.keys(changes),
        passwordChanged: Boolean(password),
      },
    })
    res.json({ user })
  })

  return router
}
