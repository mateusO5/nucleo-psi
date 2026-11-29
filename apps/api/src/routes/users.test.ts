import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

const { prismaMock, auditMock } = vi.hoisted(() => ({
  prismaMock: {
    user: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      groupBy: vi.fn(),
    },
    psychologist: { findUnique: vi.fn() },
    patient: { count: vi.fn() },
    appointment: { count: vi.fn(), findMany: vi.fn() },
    auditLog: { findMany: vi.fn() },
  },
  auditMock: vi.fn(),
}))

vi.mock('../lib/prisma.js', () => ({ prisma: prismaMock }))
vi.mock('../lib/audit.js', () => ({ audit: auditMock }))

import { createApp } from '../app.js'
import { signToken } from '../middlewares/auth.js'

type TestUser = { id: number; name: string; email: string; role: string; status: string; passwordHash: string }

const admin: TestUser = { id: 1, name: 'Admin', email: 'admin@x.com', role: 'ADMIN', status: 'ATIVO', passwordHash: 'h' }
const psicologo: TestUser = { id: 2, name: 'Ana', email: 'ana@x.com', role: 'PSICOLOGO', status: 'ATIVO', passwordHash: 'h' }

let users: TestUser[]
const app = createApp()

const as = (user: TestUser) => `token=${signToken(user.id)}`

describe('/users e /dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.psychologist.findUnique.mockReset()
    users = [admin, psicologo]
    // Resolve tanto a busca por id (sessão e alvo) quanto por e-mail (conflito).
    prismaMock.user.findUnique.mockImplementation(async ({ where }) =>
      where.id !== undefined ? users.find((u) => u.id === where.id) ?? null : users.find((u) => u.email === where.email) ?? null,
    )
    prismaMock.user.update.mockImplementation(async ({ where, data }) => ({
      ...users.find((u) => u.id === where.id),
      ...data,
    }))
    prismaMock.user.create.mockImplementation(async ({ data }) => ({ id: 99, status: 'ATIVO', ...data }))
    prismaMock.appointment.findMany.mockResolvedValue([])
    prismaMock.auditLog.findMany.mockResolvedValue([])
  })

  describe('controle de acesso', () => {
    it('sem login retorna 401', async () => {
      expect((await request(app).get('/api/users')).status).toBe(401)
    })

    it.each(['/api/users', '/api/users/1', '/api/dashboard'])('psicólogo não acessa %s', async (path) => {
      expect((await request(app).get(path).set('Cookie', as(psicologo))).status).toBe(403)
    })
  })

  describe('GET /users', () => {
    it('lista com paginação e aplica filtros', async () => {
      prismaMock.user.findMany.mockResolvedValue([{ id: 2, name: 'Ana' }])
      prismaMock.user.count.mockResolvedValue(11)

      const res = await request(app)
        .get('/api/users?search=ana&role=PSICOLOGO&status=ATIVO&page=2&pageSize=5')
        .set('Cookie', as(admin))

      expect(res.status).toBe(200)
      expect(res.body).toEqual({ items: [{ id: 2, name: 'Ana' }], total: 11, page: 2, pageSize: 5 })
      expect(prismaMock.user.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 5,
          take: 5,
          where: {
            role: 'PSICOLOGO',
            status: 'ATIVO',
            OR: [{ name: { contains: 'ana' } }, { email: { contains: 'ana' } }],
          },
        }),
      )
    })

    it('não expõe o hash da senha', async () => {
      prismaMock.user.findMany.mockResolvedValue([])
      prismaMock.user.count.mockResolvedValue(0)
      await request(app).get('/api/users').set('Cookie', as(admin))
      const { select } = prismaMock.user.findMany.mock.calls[0][0]
      expect(select.passwordHash).toBeUndefined()
    })

    it('filtro inválido retorna 400', async () => {
      expect((await request(app).get('/api/users?role=XYZ').set('Cookie', as(admin))).status).toBe(400)
    })
  })

  describe('GET /users/:id', () => {
    it('retorna 404 quando não existe', async () => {
      expect((await request(app).get('/api/users/999').set('Cookie', as(admin))).status).toBe(404)
    })
  })

  describe('POST /users', () => {
    const body = { name: 'Novo', email: 'Novo@X.com', password: 'senha1234', role: 'ATENDENTE' }

    it('cria usuário com senha criptografada e registra auditoria', async () => {
      const res = await request(app).post('/api/users').set('Cookie', as(admin)).send(body)

      expect(res.status).toBe(201)
      const { data } = prismaMock.user.create.mock.calls[0][0]
      expect(data.email).toBe('novo@x.com')
      expect(data.passwordHash).toMatch(/^\$2/)
      expect(data.password).toBeUndefined()
      expect(auditMock).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 1, action: 'USER_CREATE', entityId: 99 }),
      )
    })

    it('e-mail duplicado retorna 409', async () => {
      const res = await request(app)
        .post('/api/users')
        .set('Cookie', as(admin))
        .send({ ...body, email: 'ana@x.com' })
      expect(res.status).toBe(409)
      expect(res.body.code).toBe('EMAIL_IN_USE')
      expect(prismaMock.user.create).not.toHaveBeenCalled()
    })

    it('senha curta retorna 400', async () => {
      const res = await request(app).post('/api/users').set('Cookie', as(admin)).send({ ...body, password: '123' })
      expect(res.status).toBe(400)
    })

    it('direciona criação de psicólogo para o cadastro completo', async () => {
      const res = await request(app)
        .post('/api/users')
        .set('Cookie', as(admin))
        .send({ ...body, role: 'PSICOLOGO' })
      expect(res.status).toBe(409)
      expect(res.body.code).toBe('PSYCHOLOGIST_PROFILE_REQUIRED')
      expect(prismaMock.user.create).not.toHaveBeenCalled()
    })
  })

  describe('PATCH /users/:id', () => {
    it('altera situação e audita os campos sem registrar valores pessoais', async () => {
      const res = await request(app)
        .patch('/api/users/2')
        .set('Cookie', as(admin))
        .send({ status: 'BLOQUEADO' })

      expect(res.status).toBe(200)
      expect(auditMock).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 1,
          action: 'USER_UPDATE',
          entityId: 2,
          details: { changedFields: ['status'], passwordChanged: false },
        }),
      )
      expect(JSON.stringify(auditMock.mock.calls[0][0])).not.toContain('BLOQUEADO')
    })

    it('criptografa nova senha e não a registra na auditoria', async () => {
      await request(app).patch('/api/users/2').set('Cookie', as(admin)).send({ password: 'novasenha123' })

      const { data } = prismaMock.user.update.mock.calls[0][0]
      expect(data.passwordHash).toMatch(/^\$2/)
      expect(data.password).toBeUndefined()
      expect(JSON.stringify(auditMock.mock.calls[0][0])).not.toContain('novasenha123')
    })

    it('usuário inexistente retorna 404', async () => {
      expect((await request(app).patch('/api/users/999').set('Cookie', as(admin)).send({ name: 'X' })).status).toBe(404)
    })

    it('rejeita atualização sem campos', async () => {
      const res = await request(app).patch('/api/users/2').set('Cookie', as(admin)).send({})
      expect(res.status).toBe(400)
      expect(res.body.code).toBe('EMPTY_UPDATE')
      expect(prismaMock.user.update).not.toHaveBeenCalled()
    })

    it('e-mail já usado por outro usuário retorna 409', async () => {
      const res = await request(app).patch('/api/users/2').set('Cookie', as(admin)).send({ email: 'admin@x.com' })
      expect(res.status).toBe(409)
    })

    it.each([{ role: 'PSICOLOGO' }, { status: 'INATIVO' }, { status: 'BLOQUEADO' }])(
      'impede remover o último administrador ativo (%o)',
      async (changes) => {
        prismaMock.user.count.mockResolvedValue(0)
        const res = await request(app).patch('/api/users/1').set('Cookie', as(admin)).send(changes)
        expect(res.status).toBe(409)
        expect(res.body.code).toBe('LAST_ADMIN')
        expect(prismaMock.user.update).not.toHaveBeenCalled()
      },
    )

    it('permite rebaixar administrador quando há outro ativo', async () => {
      prismaMock.user.count.mockResolvedValue(1)
      const res = await request(app).patch('/api/users/1').set('Cookie', as(admin)).send({ role: 'ATENDENTE' })
      expect(res.status).toBe(200)
    })

    it('exige cadastro do perfil antes de atribuir o papel de psicólogo', async () => {
      prismaMock.psychologist.findUnique.mockResolvedValue(null)
      const res = await request(app).patch('/api/users/1').set('Cookie', as(admin)).send({ role: 'PSICOLOGO' })
      expect(res.status).toBe(409)
      expect(res.body.code).toBe('PSYCHOLOGIST_PROFILE_REQUIRED')
    })

    it('impede remover o papel de uma conta com perfil de psicólogo', async () => {
      const res = await request(app).patch('/api/users/2').set('Cookie', as(admin)).send({ role: 'ATENDENTE' })
      expect(res.status).toBe(409)
      expect(res.body.code).toBe('PSYCHOLOGIST_ROLE_LOCKED')
    })

    it('alterar só o nome do último admin é permitido', async () => {
      prismaMock.user.count.mockResolvedValue(0)
      const res = await request(app).patch('/api/users/1').set('Cookie', as(admin)).send({ name: 'Novo nome' })
      expect(res.status).toBe(200)
    })
  })

  describe('GET /dashboard', () => {
    it('retorna os indicadores', async () => {
      prismaMock.user.groupBy.mockResolvedValue([
        { status: 'ATIVO', _count: { _all: 4 } },
        { status: 'BLOQUEADO', _count: { _all: 1 } },
      ])
      prismaMock.patient.count.mockResolvedValue(7)
      prismaMock.appointment.count.mockResolvedValueOnce(3).mockResolvedValueOnce(2)

      const res = await request(app).get('/api/dashboard').set('Cookie', as(admin))

      expect(res.status).toBe(200)
      expect(res.body).toEqual({
        users: { ATIVO: 4, INATIVO: 0, BLOQUEADO: 1 },
        activePatients: 7,
        appointmentsToday: 3,
        pendingConfirmation: 2,
        todayAppointments: [],
        recentActivities: [],
      })
    })
  })
})
