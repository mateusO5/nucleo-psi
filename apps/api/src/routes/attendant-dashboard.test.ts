import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findUnique: vi.fn() },
    patient: { count: vi.fn() },
    psychologist: { count: vi.fn() },
    appointment: { count: vi.fn(), findMany: vi.fn() },
  },
}))

vi.mock('../lib/prisma.js', () => ({ prisma: prismaMock }))

import { createApp } from '../app.js'
import { signToken } from '../middlewares/auth.js'

const users = {
  ADMIN: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'ADMIN', status: 'ATIVO' },
  PSYCHOLOGIST: { id: 2, name: 'Psicóloga', email: 'psych@example.com', role: 'PSICOLOGO', status: 'ATIVO' },
  ATTENDANT: { id: 3, name: 'Atendente', email: 'attendant@example.com', role: 'ATENDENTE', status: 'ATIVO' },
}
const app = createApp()
const as = (user: (typeof users)[keyof typeof users]) => `token=${signToken(user.id)}`

describe('/attendant-dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.user.findUnique.mockImplementation(async ({ where }) =>
      Object.values(users).find((user) => user.id === where.id) ?? null,
    )
    prismaMock.patient.count.mockResolvedValue(18)
    prismaMock.psychologist.count.mockResolvedValue(8)
    prismaMock.appointment.count.mockResolvedValueOnce(4).mockResolvedValueOnce(2)
    prismaMock.appointment.findMany.mockResolvedValue([{
      id: 5,
      startsAt: new Date('2026-11-09T14:00:00.000Z'),
      status: 'AGENDADO',
      patient: { name: 'Paciente de demonstração' },
      psychologist: { user: { name: 'Psicóloga de demonstração' } },
    }])
  })

  it.each([users.ADMIN, users.PSYCHOLOGIST])('restringe o painel a usuários atendentes', async (user) => {
    const response = await request(app).get('/api/attendant-dashboard').set('Cookie', as(user))

    expect(response.status).toBe(403)
    expect(prismaMock.patient.count).not.toHaveBeenCalled()
    expect(prismaMock.appointment.findMany).not.toHaveBeenCalled()
  })

  it('retorna indicadores e agenda atual para a atendente', async () => {
    const response = await request(app).get('/api/attendant-dashboard').set('Cookie', as(users.ATTENDANT))

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      activePatients: 18,
      activePsychologists: 8,
      appointmentsToday: 4,
      pendingConfirmation: 2,
      todayAppointments: [{
        id: 5,
        status: 'AGENDADO',
        patient: { name: 'Paciente de demonstração' },
        psychologist: { user: { name: 'Psicóloga de demonstração' } },
      }],
    })
    expect(prismaMock.appointment.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { startsAt: { gte: expect.any(Date), lt: expect.any(Date) } },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: 6,
      select: expect.not.objectContaining({ notes: true }),
    }))
  })
})
