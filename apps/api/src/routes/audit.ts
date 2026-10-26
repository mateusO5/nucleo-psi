import { Router } from 'express'
import { z } from 'zod'
import type { Prisma } from '@prisma/client'
import { prisma } from '../lib/prisma.js'
import { requireAuth, requireRole } from '../middlewares/auth.js'

const listSchema = z.object({
  userId: z.coerce.number().int().positive().optional(),
  action: z.string().trim().min(1).max(100).optional(),
  entity: z.string().trim().min(1).max(100).optional(),
  from: z.string().date().optional(),
  to: z.string().date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
}).refine(({ from, to }) => !from || !to || from <= to, {
  message: 'A data inicial deve ser anterior ou igual à data final',
})

export function createAuditRouter() {
  const router = Router()
  router.use(requireAuth, requireRole('ADMIN'))

  router.get('/', async (req, res) => {
    const filters = listSchema.parse(req.query)
    const endDate = filters.to ? new Date(`${filters.to}T00:00:00.000Z`) : undefined
    endDate?.setUTCDate(endDate.getUTCDate() + 1)
    const where: Prisma.AuditLogWhereInput = {
      ...(filters.userId && { userId: filters.userId }),
      ...(filters.action && { action: filters.action }),
      ...(filters.entity && { entity: filters.entity }),
      ...((filters.from || filters.to) && {
        createdAt: {
          ...(filters.from && { gte: new Date(`${filters.from}T00:00:00.000Z`) }),
          ...(endDate && { lt: endDate }),
        },
      }),
    }

    const [rows, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        select: {
          id: true,
          userId: true,
          action: true,
          entity: true,
          entityId: true,
          createdAt: true,
          user: { select: { name: true, email: true } },
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (filters.page - 1) * filters.pageSize,
        take: filters.pageSize,
      }),
      prisma.auditLog.count({ where }),
    ])

    res.json({ items: rows, total, page: filters.page, pageSize: filters.pageSize })
  })

  return router
}
