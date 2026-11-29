import { beforeEach, describe, expect, it, vi } from 'vitest'
import request from 'supertest'

const { prismaMock, auditMock } = vi.hoisted(() => ({
  prismaMock: {
    user: { findUnique: vi.fn() },
    psychologist: { findUnique: vi.fn() },
    patient: { findUnique: vi.fn() },
    appointment: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
  auditMock: vi.fn(),
}))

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
const baseAppointment = {
  id: 20,
  patientId: 30,
  psychologistId: 10,
  startsAt: new Date('2026-10-27T12:00:00.000Z'),
  endsAt: new Date('2026-10-27T13:00:00.000Z'),
  status: 'AGENDADO',
}

describe('/appointments', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    prismaMock.user.findUnique.mockImplementation(async ({ where }) =>
      Object.values(users).find((user) => user.id === where.id) ?? null,
    )
    prismaMock.psychologist.findUnique.mockResolvedValue({ id: 10, userId: 2 })
    prismaMock.patient.findUnique.mockResolvedValue({ id: 30, status: 'ATIVO', psychologistId: 10 })
    prismaMock.appointment.findFirst.mockResolvedValue(null)
    prismaMock.appointment.findUnique.mockResolvedValue(baseAppointment)
    prismaMock.appointment.create.mockResolvedValue({ ...baseAppointment, id: 21 })
    prismaMock.appointment.update.mockImplementation(async ({ where, data }) => ({
      ...baseAppointment,
      ...data,
      id: where.id,
    }))
  })

  it('exige intervalo válido e limita consultas do psicólogo ao próprio calendário', async () => {
    const missingRange = await request(app).get('/api/appointments').set('Cookie', as('PSICOLOGO'))
    expect(missingRange.status).toBe(400)

    prismaMock.appointment.findMany.mockResolvedValue([])
    prismaMock.appointment.count.mockResolvedValue(0)
    const res = await request(app)
      .get('/api/appointments?from=2026-10-27T00:00:00.000Z&to=2026-10-28T00:00:00.000Z')
      .set('Cookie', as('PSICOLOGO'))
    expect(res.status).toBe(200)
    expect(prismaMock.appointment.findMany.mock.calls[0][0].where).toMatchObject({
      psychologist: { userId: 2 },
    })
  })

  it('cria agendamento auditado para paciente ativo e sem conflito', async () => {
    const res = await request(app)
      .post('/api/appointments')
      .set('Cookie', as('ATENDENTE'))
      .send({
        patientId: 30,
        psychologistId: 10,
        startsAt: '2026-10-27T12:00:00.000Z',
        endsAt: '2026-10-27T13:00:00.000Z',
      })
    expect(res.status).toBe(201)
    expect(prismaMock.appointment.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        psychologistId: 10,
        status: { not: 'CANCELADO' },
        startsAt: { lt: new Date('2026-10-27T13:00:00.000Z') },
        endsAt: { gt: new Date('2026-10-27T12:00:00.000Z') },
      }),
    }))
    expect(auditMock).toHaveBeenCalledWith(expect.objectContaining({
      userId: 3,
      action: 'APPOINTMENT_CREATE',
      entityId: 21,
    }))
  })

  it('rejeita horários sobrepostos e pacientes inativos', async () => {
    prismaMock.appointment.findFirst.mockResolvedValueOnce({ id: 19 })
    const conflict = await request(app)
      .post('/api/appointments')
      .set('Cookie', as('ADMIN'))
      .send({
        patientId: 30,
        psychologistId: 10,
        startsAt: '2026-10-27T12:00:00.000Z',
        endsAt: '2026-10-27T13:00:00.000Z',
      })
    expect(conflict.status).toBe(409)
    expect(conflict.body.code).toBe('APPOINTMENT_CONFLICT')

    prismaMock.appointment.findFirst.mockResolvedValue(null)
    prismaMock.patient.findUnique.mockResolvedValue({ id: 30, status: 'INATIVO', psychologistId: 10 })
    const inactive = await request(app)
      .post('/api/appointments')
      .set('Cookie', as('ADMIN'))
      .send({
        patientId: 30,
        psychologistId: 10,
        startsAt: '2026-10-27T12:00:00.000Z',
        endsAt: '2026-10-27T13:00:00.000Z',
      })
    expect(inactive.status).toBe(409)
    expect(inactive.body.code).toBe('PATIENT_INACTIVE')
    expect(prismaMock.appointment.create).not.toHaveBeenCalled()
  })

  it('impede psicólogo de criar agendamento e impede vínculo inconsistente', async () => {
    const denied = await request(app)
      .post('/api/appointments')
      .set('Cookie', as('PSICOLOGO'))
      .send({
        patientId: 30,
        psychologistId: 10,
        startsAt: '2026-10-27T12:00:00.000Z',
        endsAt: '2026-10-27T13:00:00.000Z',
      })
    expect(denied.status).toBe(403)

    prismaMock.patient.findUnique.mockResolvedValue({ id: 30, status: 'ATIVO', psychologistId: 11 })
    const mismatch = await request(app)
      .post('/api/appointments')
      .set('Cookie', as('ADMIN'))
      .send({
        patientId: 30,
        psychologistId: 10,
        startsAt: '2026-10-27T12:00:00.000Z',
        endsAt: '2026-10-27T13:00:00.000Z',
      })
    expect(mismatch.status).toBe(409)
    expect(mismatch.body.code).toBe('PATIENT_PSYCHOLOGIST_MISMATCH')
  })

  it('valida transições e permite confirmar apenas ao psicólogo responsável', async () => {
    const denied = await request(app)
      .post('/api/appointments/20/status')
      .set('Cookie', as('ADMIN'))
      .send({ status: 'CONFIRMADO' })
    expect(denied.status).toBe(403)

    prismaMock.appointment.findFirst.mockResolvedValue(baseAppointment)
    const confirmed = await request(app)
      .post('/api/appointments/20/status')
      .set('Cookie', as('PSICOLOGO'))
      .send({ status: 'CONFIRMADO' })
    expect(confirmed.status).toBe(200)
    expect(prismaMock.appointment.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 20 },
      data: expect.objectContaining({
        status: 'CONFIRMADO',
        confirmedById: 2,
        confirmedAt: expect.any(Date),
      }),
    }))
    expect(auditMock).toHaveBeenCalledWith(expect.objectContaining({ action: 'APPOINTMENT_STATUS' }))
  })

  it('não permite ao psicólogo alterar atendimentos de outro profissional', async () => {
    prismaMock.appointment.findFirst.mockResolvedValue(null)
    const response = await request(app)
      .post('/api/appointments/99/status')
      .set('Cookie', as('PSICOLOGO'))
      .send({ status: 'CONFIRMADO' })

    expect(response.status).toBe(404)
    expect(prismaMock.appointment.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 99, psychologist: { userId: users.PSICOLOGO.id } },
    }))
    expect(prismaMock.appointment.update).not.toHaveBeenCalled()
  })

  it('impede transições inválidas e permite registrar ausência de atendimento confirmado', async () => {
    prismaMock.appointment.findFirst.mockResolvedValue({ ...baseAppointment, status: 'AGENDADO' })
    const invalid = await request(app)
      .post('/api/appointments/20/status')
      .set('Cookie', as('PSICOLOGO'))
      .send({ status: 'REALIZADO' })
    expect(invalid.status).toBe(409)
    expect(invalid.body.code).toBe('INVALID_TRANSITION')

    prismaMock.appointment.findFirst.mockResolvedValue({ ...baseAppointment, status: 'CONFIRMADO' })
    const absent = await request(app)
      .post('/api/appointments/20/status')
      .set('Cookie', as('PSICOLOGO'))
      .send({ status: 'FALTOU' })
    expect(absent.status).toBe(200)
    expect(prismaMock.appointment.update).toHaveBeenLastCalledWith(expect.objectContaining({
      data: { status: 'FALTOU' },
    }))
  })
})
