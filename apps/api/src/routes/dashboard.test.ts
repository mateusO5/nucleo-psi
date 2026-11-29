import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findUnique: vi.fn(), groupBy: vi.fn() },
    patient: { count: vi.fn() },
    appointment: { count: vi.fn(), findMany: vi.fn() },
    auditLog: { findMany: vi.fn() },
  },
}))

vi.mock('../lib/prisma.js', () => ({ prisma: prismaMock }))

import { createApp } from '../app.js'
import { signToken } from '../middlewares/auth.js'

const users = {
  ADMIN: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'ADMIN', status: 'ATIVO' },
  ATENDENTE: { id: 2, name: 'Bia', email: 'bia@example.com', role: 'ATENDENTE', status: 'ATIVO' },
}
const app = createApp()
const as = (role: keyof typeof users) => `token=${signToken(users[role].id)}`

describe('/dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.user.findUnique.mockImplementation(async ({ where }) =>
      Object.values(users).find((user) => user.id === where.id) ?? null,
    )
    prismaMock.user.groupBy.mockResolvedValue([
      { status: 'ATIVO', _count: { _all: 4 } },
      { status: 'INATIVO', _count: { _all: 2 } },
      { status: 'BLOQUEADO', _count: { _all: 1 } },
    ])
    prismaMock.patient.count.mockResolvedValue(7)
    prismaMock.appointment.count.mockResolvedValueOnce(3).mockResolvedValueOnce(5)
    prismaMock.appointment.findMany.mockResolvedValue([{
      id: 12,
      startsAt: new Date('2026-10-27T12:00:00.000Z'),
      status: 'CONFIRMADO',
      patient: { name: 'Paciente' },
      psychologist: { user: { name: 'Psicóloga' } },
    }])
    prismaMock.auditLog.findMany.mockResolvedValue([{
      id: 22,
      action: 'APPOINTMENT_STATUS',
      details: { to: 'CONFIRMADO', clinicalNote: 'não deve ser exposta' },
      createdAt: new Date('2026-10-27T11:00:00.000Z'),
      user: { name: 'Admin' },
    }])
  })

  it('restringe o painel ao administrador', async () => {
    const response = await request(app).get('/api/dashboard').set('Cookie', as('ATENDENTE'))

    expect(response.status).toBe(403)
    expect(prismaMock.appointment.findMany).not.toHaveBeenCalled()
    expect(prismaMock.auditLog.findMany).not.toHaveBeenCalled()
  })

  it('retorna indicadores, agenda limitada e atividades sem detalhes sensíveis', async () => {
    const response = await request(app).get('/api/dashboard').set('Cookie', as('ADMIN'))

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      users: { ATIVO: 4, INATIVO: 2, BLOQUEADO: 1 },
      activePatients: 7,
      appointmentsToday: 3,
      pendingConfirmation: 5,
      todayAppointments: [{
        id: 12,
        status: 'CONFIRMADO',
        patient: { name: 'Paciente' },
        psychologist: { user: { name: 'Psicóloga' } },
      }],
      recentActivities: [{
        id: 22,
        description: 'Atendimento confirmado',
        category: 'appointment',
        user: { name: 'Admin' },
      }],
    })
    expect(response.body.recentActivities[0]).not.toHaveProperty('details')
    expect(response.body.recentActivities[0]).not.toHaveProperty('clinicalNote')
    expect(prismaMock.appointment.findMany).toHaveBeenCalledWith(expect.objectContaining({
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      take: 5,
      select: expect.not.objectContaining({ notes: true }),
    }))
    expect(prismaMock.auditLog.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { action: { in: expect.arrayContaining(['PATIENT_CREATE', 'APPOINTMENT_STATUS']) } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 5,
      select: expect.not.objectContaining({ entityId: true }),
    }))
    expect(prismaMock.auditLog.findMany.mock.calls[0][0].where.action.in).not.toContain('LOGIN')
    expect(prismaMock.auditLog.findMany.mock.calls[0][0].where.action.in).not.toContain('LOGOUT')
  })
})
