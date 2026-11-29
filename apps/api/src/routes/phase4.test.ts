import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

const { prismaMock, auditMock } = vi.hoisted(() => {
  const prismaMock = {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    psychologist: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    patient: {
      findFirst: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  }
  return { prismaMock, auditMock: vi.fn() }
})

vi.mock('../lib/prisma.js', () => ({ prisma: prismaMock }))
vi.mock('../lib/audit.js', () => ({ audit: auditMock }))

import { createApp } from '../app.js'
import { signToken } from '../middlewares/auth.js'

const users = {
  ADMIN: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'ADMIN', status: 'ATIVO' },
  PSICOLOGO: { id: 2, name: 'Ana', email: 'ana@example.com', role: 'PSICOLOGO', status: 'ATIVO' },
  ATENDENTE: { id: 3, name: 'Bia', email: 'bia@example.com', role: 'ATENDENTE', status: 'ATIVO' },
}
const app = createApp()
const as = (role: keyof typeof users) => `token=${signToken(users[role].id)}`

describe('fase 4: psicólogos e pacientes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.user.findUnique.mockImplementation(async ({ where }) =>
      Object.values(users).find((user) => user.id === where.id) ?? null,
    )
    prismaMock.user.findFirst.mockResolvedValue(null)
    prismaMock.psychologist.findFirst.mockResolvedValue(null)
    prismaMock.psychologist.findUnique.mockResolvedValue({
      id: 10,
      userId: 2,
      crp: 'CRP 06/11111',
      user: { id: 2, name: 'Ana', email: 'ana@example.com', status: 'ATIVO' },
    })
    prismaMock.$transaction.mockImplementation(async (callback) => callback(prismaMock))
  })

  describe('psicólogos', () => {
    it('permite consulta ao atendente e nega listagem ao psicólogo', async () => {
      prismaMock.psychologist.findMany.mockResolvedValue([])
      prismaMock.psychologist.count.mockResolvedValue(0)

      expect((await request(app).get('/api/psychologists').set('Cookie', as('ATENDENTE'))).status).toBe(200)
      expect((await request(app).get('/api/psychologists').set('Cookie', as('PSICOLOGO'))).status).toBe(403)
    })

    it('cria usuário e perfil psicólogo em transação, sem expor hash', async () => {
      prismaMock.user.create.mockResolvedValue({ id: 9 })
      prismaMock.psychologist.create.mockImplementation(async ({ data, select }) => ({
        id: 11,
        ...data,
        user: { id: 9, name: 'Nova', email: 'nova@example.com', status: 'ATIVO' },
        select,
      }))

      const res = await request(app)
        .post('/api/psychologists')
        .set('Cookie', as('ADMIN'))
        .send({
          name: 'Nova',
          email: 'NOVA@example.com',
          password: 'senha1234',
          crp: 'CRP 06/33333',
        })

      expect(res.status).toBe(201)
      expect(prismaMock.user.create.mock.calls[0][0].data).toMatchObject({
        email: 'nova@example.com',
        role: 'PSICOLOGO',
      })
      expect(prismaMock.user.create.mock.calls[0][0].data.passwordHash).toMatch(/^\$2/)
      expect(res.body.psychologist.passwordHash).toBeUndefined()
      expect(auditMock).toHaveBeenCalledWith(expect.objectContaining({ action: 'PSYCHOLOGIST_CREATE' }))
    })

    it('exibe somente o perfil próprio na rota /me', async () => {
      prismaMock.psychologist.findUnique.mockResolvedValue({ id: 10, userId: 2, crp: 'CRP 06/11111' })
      const res = await request(app).get('/api/psychologists/me').set('Cookie', as('PSICOLOGO'))
      expect(res.status).toBe(200)
      expect(prismaMock.psychologist.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { userId: 2 } }),
      )
    })
  })

  describe('pacientes', () => {
    it('filtra listagem do psicólogo pelo vínculo', async () => {
      prismaMock.patient.findMany.mockResolvedValue([])
      prismaMock.patient.count.mockResolvedValue(0)
      const res = await request(app).get('/api/patients').set('Cookie', as('PSICOLOGO'))

      expect(res.status).toBe(200)
      expect(prismaMock.patient.findMany.mock.calls[0][0].where).toMatchObject({
        psychologist: { userId: 2 },
      })
      expect(prismaMock.patient.count.mock.calls[0][0].where).toMatchObject({
        psychologist: { userId: 2 },
      })
    })

    it('esconde com 404 o paciente de outro psicólogo', async () => {
      prismaMock.patient.findFirst.mockResolvedValue(null)
      const res = await request(app).get('/api/patients/55').set('Cookie', as('PSICOLOGO'))

      expect(res.status).toBe(404)
      expect(prismaMock.patient.findFirst.mock.calls[0][0].where).toMatchObject({
        id: 55,
        psychologist: { userId: 2 },
      })
    })

    it('bloqueia criação de pacientes pelo psicólogo', async () => {
      const res = await request(app)
        .post('/api/patients')
        .set('Cookie', as('PSICOLOGO'))
        .send({ name: 'Paciente', psychologistId: 10 })
      expect(res.status).toBe(403)
      expect(prismaMock.patient.create).not.toHaveBeenCalled()
    })

    it('registra auditoria ao criar paciente', async () => {
      prismaMock.psychologist.findUnique.mockResolvedValue({ id: 10 })
      prismaMock.patient.create.mockResolvedValue({ id: 44, psychologistId: 10 })
      const res = await request(app)
        .post('/api/patients')
        .set('Cookie', as('ATENDENTE'))
        .send({ name: 'Paciente', psychologistId: 10, birthDate: '2000-02-03' })

      expect(res.status).toBe(201)
      expect(auditMock).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'PATIENT_CREATE', userId: 3, entityId: 44 }),
      )
    })
  })
})
