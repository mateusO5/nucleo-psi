import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcryptjs'

const { prismaMock, auditMock } = vi.hoisted(() => ({
  prismaMock: { user: { findUnique: vi.fn() } },
  auditMock: vi.fn(),
}))

vi.mock('../lib/prisma.js', () => ({ prisma: prismaMock }))
vi.mock('../lib/audit.js', () => ({ audit: auditMock }))

import { createApp } from '../app.js'

const makeUser = (overrides = {}) => ({
  id: 1,
  name: 'Ana',
  email: 'ana@nucleopsi.com',
  passwordHash: bcrypt.hashSync('senha123', 4),
  role: 'PSICOLOGO',
  status: 'ATIVO',
  ...overrides,
})

async function loginAs(app: ReturnType<typeof createApp>, user = makeUser()) {
  prismaMock.user.findUnique.mockResolvedValue(user)
  const res = await request(app).post('/api/auth/login').send({ email: user.email, password: 'senha123' })
  return res.headers['set-cookie'] as unknown as string[]
}

describe('auth', () => {
  let app: ReturnType<typeof createApp>

  beforeEach(() => {
    vi.clearAllMocks()
    app = createApp()
  })

  it('login válido define cookie httpOnly e registra auditoria', async () => {
    prismaMock.user.findUnique.mockResolvedValue(makeUser())

    const res = await request(app).post('/api/auth/login').send({ email: 'ana@nucleopsi.com', password: 'senha123' })

    expect(res.status).toBe(200)
    expect(res.body.user).toEqual({ id: 1, name: 'Ana', email: 'ana@nucleopsi.com', role: 'PSICOLOGO' })
    expect(res.headers['set-cookie'][0]).toMatch(/token=.*HttpOnly/i)
    expect(auditMock).toHaveBeenCalledWith(expect.objectContaining({ userId: 1, action: 'LOGIN' }))
  })

  it('senha incorreta retorna 401', async () => {
    prismaMock.user.findUnique.mockResolvedValue(makeUser())
    const res = await request(app).post('/api/auth/login').send({ email: 'ana@nucleopsi.com', password: 'errada' })
    expect(res.status).toBe(401)
    expect(res.body.code).toBe('INVALID_CREDENTIALS')
  })

  it('usuário inexistente retorna 401', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null)
    const res = await request(app).post('/api/auth/login').send({ email: 'x@x.com', password: 'senha123' })
    expect(res.status).toBe(401)
  })

  it.each(['INATIVO', 'BLOQUEADO'])('usuário %s não consegue autenticar', async (status) => {
    prismaMock.user.findUnique.mockResolvedValue(makeUser({ status }))
    const res = await request(app).post('/api/auth/login').send({ email: 'ana@nucleopsi.com', password: 'senha123' })
    expect(res.status).toBe(403)
    expect(res.body.code).toBe('USER_NOT_ACTIVE')
  })

  it('corpo inválido retorna 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'invalido' })
    expect(res.status).toBe(400)
  })

  it('bloqueia login após muitas tentativas', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null)
    let last = 0
    for (let i = 0; i < 11; i++) {
      last = (await request(app).post('/api/auth/login').send({ email: 'x@x.com', password: 'a' })).status
    }
    expect(last).toBe(429)
  })

  it('GET /me exige autenticação', async () => {
    const res = await request(app).get('/api/auth/me')
    expect(res.status).toBe(401)
  })

  it('GET /me retorna o usuário da sessão', async () => {
    const cookie = await loginAs(app)
    const res = await request(app).get('/api/auth/me').set('Cookie', cookie)
    expect(res.status).toBe(200)
    expect(res.body.user.email).toBe('ana@nucleopsi.com')
  })

  it('GET /me recusa usuário que foi inativado após o login', async () => {
    const cookie = await loginAs(app)
    prismaMock.user.findUnique.mockResolvedValue(makeUser({ status: 'INATIVO' }))
    const res = await request(app).get('/api/auth/me').set('Cookie', cookie)
    expect(res.status).toBe(401)
  })

  it('token inválido retorna 401', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'token=lixo')
    expect(res.status).toBe(401)
  })

  it('logout limpa o cookie e registra auditoria', async () => {
    const cookie = await loginAs(app)
    auditMock.mockClear()

    const res = await request(app).post('/api/auth/logout').set('Cookie', cookie)

    expect(res.status).toBe(204)
    expect(res.headers['set-cookie'][0]).toMatch(/token=;/)
    expect(auditMock).toHaveBeenCalledWith(expect.objectContaining({ userId: 1, action: 'LOGOUT' }))
  })
})
