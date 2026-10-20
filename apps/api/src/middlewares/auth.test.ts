import { beforeEach, describe, expect, it, vi } from 'vitest'
import express from 'express'
import cookieParser from 'cookie-parser'
import request from 'supertest'
import type { Role } from '@prisma/client'

const { prismaMock } = vi.hoisted(() => ({ prismaMock: { user: { findUnique: vi.fn() } } }))
vi.mock('../lib/prisma.js', () => ({ prisma: prismaMock }))

import { requireAuth, requireRole, signToken } from './auth.js'
import { errorHandler } from './error-handler.js'

// Mini app com uma rota por regra de acesso, para testar perfis × rotas.
const app = express()
app.use(cookieParser())
app.get('/qualquer', requireAuth, (_req, res) => void res.json({ ok: true }))
app.get('/admin', requireAuth, requireRole('ADMIN'), (_req, res) => void res.json({ ok: true }))
app.get('/equipe', requireAuth, requireRole('ADMIN', 'ATENDENTE'), (_req, res) => void res.json({ ok: true }))
app.use(errorHandler)

const roles: Role[] = ['ADMIN', 'PSICOLOGO', 'ATENDENTE']

function asRole(role: Role) {
  prismaMock.user.findUnique.mockResolvedValue({ id: 1, name: 'U', email: 'u@x.com', role, status: 'ATIVO' })
  return `token=${signToken(1)}`
}

describe('requireAuth / requireRole', () => {
  beforeEach(() => vi.clearAllMocks())

  it('sem cookie retorna 401', async () => {
    expect((await request(app).get('/qualquer')).status).toBe(401)
  })

  it.each(roles)('%s acessa rota autenticada', async (role) => {
    expect((await request(app).get('/qualquer').set('Cookie', asRole(role))).status).toBe(200)
  })

  it.each([
    ['/admin', { ADMIN: 200, PSICOLOGO: 403, ATENDENTE: 403 }],
    ['/equipe', { ADMIN: 200, PSICOLOGO: 403, ATENDENTE: 200 }],
  ] as const)('%s respeita o perfil', async (path, expected) => {
    for (const role of roles) {
      const res = await request(app).get(path).set('Cookie', asRole(role))
      expect(res.status, `${role} em ${path}`).toBe(expected[role])
    }
  })
})
