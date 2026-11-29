import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: { user: { findUnique: vi.fn() }, appointment: { findMany: vi.fn() } },
}))

vi.mock('../lib/prisma.js', () => ({ prisma: prismaMock }))
vi.mock('../lib/audit.js', () => ({ audit: vi.fn() }))

import { createApp } from '../app.js'
import { signToken } from '../middlewares/auth.js'

const asUser = (id: number, role: 'ADMIN' | 'PSICOLOGO' | 'ATENDENTE') => {
  prismaMock.user.findUnique.mockResolvedValue({ id, name: 'Teste', email: 't@x.com', role, status: 'ATIVO' })
  return [`token=${signToken(id)}`]
}

const reminder = (id: number, startsAt: Date) => ({
  id,
  startsAt,
  endsAt: new Date(startsAt.getTime() + 50 * 60 * 1000),
  patient: { name: `Paciente ${id}` },
  psychologist: { user: { name: 'Ana' } },
})

describe('GET /api/reminders', () => {
  let app: ReturnType<typeof createApp>

  beforeEach(() => {
    vi.clearAllMocks()
    // Fixa apenas o relógio (Date); timers reais continuam funcionando com o supertest.
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 9, 27, 10, 0, 0))
    prismaMock.appointment.findMany.mockResolvedValue([
      reminder(1, new Date(2026, 9, 27, 15, 0, 0)),
      reminder(2, new Date(2026, 9, 28, 9, 0, 0)),
      reminder(3, new Date(2026, 9, 28, 14, 0, 0)),
    ])
    app = createApp()
  })

  afterEach(() => vi.useRealTimers())

  it('exige autenticação', async () => {
    expect((await request(app).get('/api/reminders')).status).toBe(401)
  })

  it('separa os pendentes de hoje e de amanhã', async () => {
    const res = await request(app).get('/api/reminders').set('Cookie', asUser(1, 'ADMIN'))

    expect(res.status).toBe(200)
    expect(res.body).toMatchObject({ today: 1, tomorrow: 2, total: 3 })
    expect(res.body.items).toHaveLength(3)
  })

  it('consulta só atendimentos AGENDADOS até o fim de amanhã', async () => {
    await request(app).get('/api/reminders').set('Cookie', asUser(1, 'ADMIN'))

    const { where } = prismaMock.appointment.findMany.mock.calls[0][0]
    expect(where.status).toBe('AGENDADO')
    expect(where.startsAt.gte).toEqual(new Date(2026, 9, 27, 10, 0, 0))
    expect(where.startsAt.lt).toEqual(new Date(2026, 9, 29, 0, 0, 0))
  })

  it('psicólogo vê apenas os próprios; administrador não é filtrado', async () => {
    await request(app).get('/api/reminders').set('Cookie', asUser(7, 'PSICOLOGO'))
    expect(prismaMock.appointment.findMany.mock.calls[0][0].where.psychologist).toEqual({ userId: 7 })

    await request(app).get('/api/reminders').set('Cookie', asUser(1, 'ADMIN'))
    expect(prismaMock.appointment.findMany.mock.calls[1][0].where.psychologist).toBeUndefined()
  })
})
