import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import bcrypt from 'bcryptjs'
import request from 'supertest'

const { prismaMock, auditMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findUnique: vi.fn() },
    patient: { findUnique: vi.fn() },
    psychologist: { findUnique: vi.fn() },
    appointment: { findFirst: vi.fn(), findMany: vi.fn(), count: vi.fn(), create: vi.fn() },
    auditLog: { findMany: vi.fn(), count: vi.fn() },
  },
  auditMock: vi.fn(),
}))

vi.mock('./lib/prisma.js', () => ({ prisma: prismaMock }))
vi.mock('./lib/audit.js', () => ({ audit: auditMock }))

import { createApp } from './app.js'

const admin = {
  id: 1,
  name: 'Admin Demo',
  email: 'admin@example.com',
  role: 'ADMIN',
  status: 'ATIVO',
  passwordHash: '',
}
const appointment = {
  id: 100,
  patientId: 20,
  psychologistId: 10,
  startsAt: new Date('2026-10-27T13:00:00.000Z'),
  endsAt: new Date('2026-10-27T14:00:00.000Z'),
  status: 'AGENDADO',
  notes: null,
  confirmedById: null,
  confirmedAt: null,
  patient: { id: 20, name: 'Paciente Demo', status: 'ATIVO', psychologistId: 10 },
  psychologist: {
    id: 10,
    crp: 'CRP 06/12345',
    user: { id: 2, name: 'Psicóloga Demo', email: 'psychologist@example.com' },
  },
}
const app = createApp()

describe('fluxo HTTP principal', () => {
  beforeAll(async () => {
    admin.passwordHash = await bcrypt.hash('senha123', 4)
  })

  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.user.findUnique.mockImplementation(async ({ where }) =>
      where.id === admin.id || where.email === admin.email ? admin : null,
    )
    prismaMock.patient.findUnique.mockResolvedValue({
      id: 20,
      status: 'ATIVO',
      psychologistId: 10,
    })
    prismaMock.psychologist.findUnique.mockResolvedValue({ id: 10 })
    prismaMock.appointment.findFirst.mockResolvedValue(null)
    prismaMock.appointment.create.mockResolvedValue(appointment)
    prismaMock.appointment.findMany.mockResolvedValue([appointment])
    prismaMock.appointment.count.mockResolvedValue(1)
    prismaMock.auditLog.findMany.mockResolvedValue([])
    prismaMock.auditLog.count.mockResolvedValue(0)
  })

  it('autentica, agenda e consulta; expõe cabeçalhos seguros e grava auditoria', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: ' ADMIN@EXAMPLE.COM ', password: 'senha123' })

    expect(login.status).toBe(200)
    expect(login.headers['x-content-type-options']).toBe('nosniff')
    const cookieHeader = login.headers['set-cookie']?.[0]?.split(';')[0]
    if (!cookieHeader) throw new Error('Cookie de sessão não foi retornado')
    expect(cookieHeader).toContain('token=')

    const booking = await request(app)
      .post('/api/appointments')
      .set('Cookie', cookieHeader)
      .send({
        patientId: 20,
        psychologistId: 10,
        startsAt: appointment.startsAt.toISOString(),
        endsAt: appointment.endsAt.toISOString(),
      })
    expect(booking.status).toBe(201)
    expect(booking.body.appointment.id).toBe(100)

    const calendar = await request(app)
      .get('/api/appointments?from=2026-10-27T00:00:00.000Z&to=2026-10-28T00:00:00.000Z')
      .set('Cookie', cookieHeader)
    expect(calendar.status).toBe(200)
    expect(calendar.body.items).toHaveLength(1)

    expect(auditMock).toHaveBeenCalledWith(expect.objectContaining({ action: 'LOGIN', userId: admin.id }))
    expect(auditMock).toHaveBeenCalledWith(expect.objectContaining({ action: 'APPOINTMENT_CREATE', entityId: 100 }))
  })
})
