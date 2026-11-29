import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findUnique: vi.fn() },
    psychologist: { findUnique: vi.fn() },
    patient: { count: vi.fn() },
    appointment: { count: vi.fn(), findMany: vi.fn() },
  },
}))

vi.mock('../lib/prisma.js', () => ({ prisma: prismaMock }))

import { createApp } from '../app.js'
import { signToken } from '../middlewares/auth.js'

const users = {
  ADMIN: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'ADMIN', status: 'ATIVO' },
  ANA: { id: 2, name: 'Ana', email: 'ana@example.com', role: 'PSICOLOGO', status: 'ATIVO' },
  BRUNO: { id: 3, name: 'Bruno', email: 'bruno@example.com', role: 'PSICOLOGO', status: 'ATIVO' },
  ATENDENTE: { id: 4, name: 'Bia', email: 'bia@example.com', role: 'ATENDENTE', status: 'ATIVO' },
}
const app = createApp()
const as = (user: (typeof users)[keyof typeof users]) => `token=${signToken(user.id)}`

const anaAppointment = {
  id: 101,
  startsAt: new Date('2026-11-09T14:00:00.000Z'),
  endsAt: new Date('2026-11-09T15:00:00.000Z'),
  status: 'AGENDADO',
  patient: { name: 'Paciente da Ana' },
}

describe('/psychologist-dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.user.findUnique.mockImplementation(async ({ where }) =>
      Object.values(users).find((user) => user.id === where.id) ?? null,
    )
    prismaMock.psychologist.findUnique.mockImplementation(async ({ where }) => ({
      id: where.userId === users.ANA.id ? 11 : 22,
    }))
    prismaMock.patient.count.mockResolvedValue(6)
    prismaMock.appointment.count
      .mockResolvedValueOnce(2)
      .mockResolvedValueOnce(3)
      .mockResolvedValueOnce(4)
      .mockResolvedValueOnce(8)
    prismaMock.appointment.findMany
      .mockResolvedValueOnce([anaAppointment])
      .mockResolvedValueOnce([anaAppointment])
      .mockResolvedValueOnce([anaAppointment])
  })

  it.each([users.ADMIN, users.ATENDENTE])('nega acesso a perfis que não são psicólogos', async (user) => {
    const response = await request(app).get('/api/psychologist-dashboard').set('Cookie', as(user))

    expect(response.status).toBe(403)
    expect(prismaMock.psychologist.findUnique).not.toHaveBeenCalled()
    expect(prismaMock.appointment.findMany).not.toHaveBeenCalled()
  })

  it('resolve o perfil da sessão e limita todas as consultas ao psicólogo autenticado', async () => {
    const response = await request(app).get('/api/psychologist-dashboard').set('Cookie', as(users.ANA))

    expect(response.status).toBe(200)
    expect(prismaMock.psychologist.findUnique).toHaveBeenCalledWith({
      where: { userId: users.ANA.id },
      select: { id: true },
    })
    expect(response.body).toMatchObject({
      activePatients: 6,
      appointmentsToday: 2,
      pendingConfirmation: 3,
      appointmentsNextSevenDays: 4,
      todayAppointments: [{ patient: { name: 'Paciente da Ana' }, status: 'AGENDADO' }],
      pendingAppointments: [{ patient: { name: 'Paciente da Ana' } }],
      upcomingAppointments: [{ patient: { name: 'Paciente da Ana' } }],
    })

    expect(prismaMock.patient.count).toHaveBeenCalledWith({
      where: { psychologistId: 11, status: 'ATIVO' },
    })
    const [todayCount, pendingCount, sevenDayCount] = prismaMock.appointment.count.mock.calls.map(([options]) => options)
    expect(todayCount.where).toMatchObject({
      psychologistId: 11,
      status: { not: 'CANCELADO' },
      startsAt: { gte: expect.any(Date), lt: expect.any(Date) },
    })
    expect(todayCount.where.startsAt.lt.getTime() - todayCount.where.startsAt.gte.getTime()).toBe(24 * 60 * 60 * 1000)
    expect(pendingCount.where).toMatchObject({
      psychologistId: 11,
      status: 'AGENDADO',
      startsAt: { gte: expect.any(Date) },
    })
    expect(sevenDayCount.where).toMatchObject({
      psychologistId: 11,
      status: { not: 'CANCELADO' },
      startsAt: { gte: expect.any(Date), lt: expect.any(Date) },
    })
    expect(sevenDayCount.where.startsAt.lt.getTime() - sevenDayCount.where.startsAt.gte.getTime()).toBeCloseTo(7 * 24 * 60 * 60 * 1000, -3)
    for (const [options] of prismaMock.appointment.count.mock.calls) {
      expect(options.where.psychologistId).toBe(11)
    }
    for (const [options] of prismaMock.appointment.findMany.mock.calls) {
      expect(options.where.psychologistId).toBe(11)
      expect(options.select).not.toHaveProperty('notes')
    }
    expect(prismaMock.appointment.findMany.mock.calls[0][0]).toMatchObject({
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: 5,
    })
    expect(prismaMock.appointment.findMany.mock.calls[1][0]).toMatchObject({
      where: { status: 'AGENDADO' },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: 5,
    })
    expect(prismaMock.appointment.findMany.mock.calls[2][0]).toMatchObject({
      where: { psychologistId: 11, startsAt: { gte: expect.any(Date) }, status: { not: 'CANCELADO' } },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: 5,
    })
  })

  it('retorna dados com o mesmo formato, mas escopo isolado, para outro psicólogo', async () => {
    const response = await request(app).get('/api/psychologist-dashboard').set('Cookie', as(users.BRUNO))

    expect(response.status).toBe(200)
    expect(prismaMock.psychologist.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { userId: users.BRUNO.id },
    }))
    expect(prismaMock.patient.count).toHaveBeenCalledWith({
      where: { psychologistId: 22, status: 'ATIVO' },
    })
    for (const [options] of prismaMock.appointment.count.mock.calls) {
      expect(options.where.psychologistId).toBe(22)
    }
    for (const [options] of prismaMock.appointment.findMany.mock.calls) {
      expect(options.where.psychologistId).toBe(22)
    }
  })

  it('retorna erro se o usuário psicólogo não possuir perfil profissional', async () => {
    prismaMock.psychologist.findUnique.mockResolvedValue(null)
    const response = await request(app).get('/api/psychologist-dashboard').set('Cookie', as(users.ANA))

    expect(response.status).toBe(404)
    expect(response.body.code).toBe('PSYCHOLOGIST_NOT_FOUND')
    expect(prismaMock.patient.count).not.toHaveBeenCalled()
    expect(prismaMock.appointment.findMany).not.toHaveBeenCalled()
  })
})
