import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findUnique: vi.fn() },
    auditLog: { findMany: vi.fn(), count: vi.fn() },
  },
}))

vi.mock('../lib/prisma.js', () => ({ prisma: prismaMock }))

import { createApp } from '../app.js'
import { signToken } from '../middlewares/auth.js'

const users = {
  ADMIN: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'ADMIN', status: 'ATIVO' },
  PSICOLOGO: { id: 2, name: 'Ana', email: 'ana@example.com', role: 'PSICOLOGO', status: 'ATIVO' },
  ATENDENTE: { id: 3, name: 'Bia', email: 'bia@example.com', role: 'ATENDENTE', status: 'ATIVO' },
}
const app = createApp()
const as = (role: keyof typeof users) => `token=${signToken(users[role].id)}`

describe('/audit-logs', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.user.findUnique.mockImplementation(async ({ where }) =>
      Object.values(users).find((user) => user.id === where.id) ?? null,
    )
    prismaMock.auditLog.findMany.mockResolvedValue([])
    prismaMock.auditLog.count.mockResolvedValue(0)
  })

  it.each(['PSICOLOGO', 'ATENDENTE'] as const)('nega acesso para perfil %s', async (role) => {
    expect((await request(app).get('/api/audit-logs').set('Cookie', as(role))).status).toBe(403)
  })

  it('filtra por usuário, ação, entidade e intervalo com paginação', async () => {
    const res = await request(app)
      .get('/api/audit-logs?userId=3&action=LOGIN&entity=User&from=2026-10-01&to=2026-10-26&page=2&pageSize=10')
      .set('Cookie', as('ADMIN'))

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ items: [], total: 0, page: 2, pageSize: 10 })
    expect(prismaMock.auditLog.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        userId: 3,
        action: 'LOGIN',
        entity: 'User',
        createdAt: {
          gte: new Date('2026-10-01T00:00:00.000Z'),
          lt: new Date('2026-10-27T00:00:00.000Z'),
        },
      },
      skip: 10,
      take: 10,
    }))
    expect(prismaMock.auditLog.findMany.mock.calls[0][0].select.details).toBeUndefined()
  })

  it('valida intervalo e limites de paginação', async () => {
    const invalidDates = await request(app)
      .get('/api/audit-logs?from=2026-10-27&to=2026-10-26')
      .set('Cookie', as('ADMIN'))
    const invalidPage = await request(app)
      .get('/api/audit-logs?pageSize=500')
      .set('Cookie', as('ADMIN'))

    expect(invalidDates.status).toBe(400)
    expect(invalidPage.status).toBe(400)
  })
})
