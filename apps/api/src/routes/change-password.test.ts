import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'
import bcrypt from 'bcryptjs'

const { prismaMock, auditMock } = vi.hoisted(() => ({
  prismaMock: { user: { findUnique: vi.fn(), update: vi.fn() } },
  auditMock: vi.fn(),
}))

vi.mock('../lib/prisma.js', () => ({ prisma: prismaMock }))
vi.mock('../lib/audit.js', () => ({ audit: auditMock }))

import { createApp } from '../app.js'
import { signToken } from '../middlewares/auth.js'

const user = {
  id: 1,
  name: 'Ana',
  email: 'ana@nucleopsi.com',
  passwordHash: bcrypt.hashSync('senha123', 4),
  role: 'PSICOLOGO',
  status: 'ATIVO',
}

describe('POST /api/auth/change-password', () => {
  let app: ReturnType<typeof createApp>
  const cookie = [`token=${signToken(1)}`]

  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.user.findUnique.mockResolvedValue(user)
    app = createApp()
  })

  it('exige autenticação', async () => {
    const res = await request(app)
      .post('/api/auth/change-password')
      .send({ currentPassword: 'senha123', newPassword: 'novaSenha456' })
    expect(res.status).toBe(401)
  })

  it('troca a senha, grava apenas o hash e audita', async () => {
    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', cookie)
      .send({ currentPassword: 'senha123', newPassword: 'novaSenha456' })

    expect(res.status).toBe(204)
    const saved = prismaMock.user.update.mock.calls[0][0].data.passwordHash as string
    expect(saved).not.toBe('novaSenha456')
    expect(bcrypt.compareSync('novaSenha456', saved)).toBe(true)
    expect(auditMock).toHaveBeenCalledWith(expect.objectContaining({ userId: 1, action: 'PASSWORD_CHANGE' }))
  })

  it('rejeita senha atual incorreta', async () => {
    const res = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', cookie)
      .send({ currentPassword: 'errada', newPassword: 'novaSenha456' })

    expect(res.status).toBe(400)
    expect(res.body.code).toBe('INVALID_CURRENT_PASSWORD')
    expect(prismaMock.user.update).not.toHaveBeenCalled()
  })

  it('rejeita nova senha curta ou igual à atual', async () => {
    const short = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', cookie)
      .send({ currentPassword: 'senha123', newPassword: 'curta' })
    expect(short.status).toBe(400)

    const same = await request(app)
      .post('/api/auth/change-password')
      .set('Cookie', cookie)
      .send({ currentPassword: 'senha123', newPassword: 'senha123' })
    expect(same.status).toBe(400)
    expect(same.body.code).toBe('SAME_PASSWORD')
    expect(prismaMock.user.update).not.toHaveBeenCalled()
  })
})
