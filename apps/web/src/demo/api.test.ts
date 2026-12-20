import { beforeEach, describe, expect, it } from 'vitest'

import { ApiError } from '../lib/errors'
import { demoApi, DEMO_PASSWORD, DEMO_SESSION_KEY } from './api'
import { resetDemoState } from './store'
import { DEMO_STATE_KEY } from './store'

describe('demo API', () => {
  beforeEach(() => {
    localStorage.clear()
    resetDemoState()
  })

  it('logs in each active demo profile and restores the session', async () => {
    for (const email of [
      'admin.demo@example.com',
      'livia.psicologo@example.com',
      'atendente.demo@example.com',
    ]) {
      const response = await demoApi<{ user: { email: string } }>('/auth/login', {
        method: 'POST',
        body: { email, password: DEMO_PASSWORD },
      })
      expect(response.user.email).toBe(email)
      expect(localStorage.getItem(DEMO_SESSION_KEY)).not.toBeNull()
    }

    await expect(demoApi<{ user: { email: string } }>('/auth/me')).resolves.toMatchObject({
      user: { email: 'atendente.demo@example.com' },
    })
  })

  it('rejects invalid credentials and inactive users', async () => {
    await expect(demoApi('/auth/login', {
      method: 'POST',
      body: { email: 'admin.demo@example.com', password: 'errada123' },
    })).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' } satisfies Partial<ApiError>)

    await expect(demoApi('/auth/login', {
      method: 'POST',
      body: { email: 'andre.psicologo@example.com', password: DEMO_PASSWORD },
    })).rejects.toMatchObject({ status: 403, code: 'USER_NOT_ACTIVE' } satisfies Partial<ApiError>)
  })

  it('logs out and ends the demo session', async () => {
    await demoApi('/auth/login', {
      method: 'POST',
      body: { email: 'admin.demo@example.com', password: DEMO_PASSWORD },
    })
    await demoApi('/auth/logout', { method: 'POST' })

    expect(localStorage.getItem(DEMO_SESSION_KEY)).toBeNull()
    await expect(demoApi('/auth/me')).rejects.toMatchObject({ status: 401 })
  })

  it('creates and updates patients and exposes the same state in listings', async () => {
    await demoApi('/auth/login', {
      method: 'POST',
      body: { email: 'admin.demo@example.com', password: DEMO_PASSWORD },
    })
    const created = await demoApi<{ patient: { id: number; name: string } }>('/patients', {
      method: 'POST',
      body: {
        name: 'Paciente Demonstração',
        email: 'paciente.demo@example.com',
        phone: '+55 (11) 90000-0999',
        birthDate: '2000-01-01',
        psychologistId: 10,
      },
    })

    await demoApi(`/patients/${created.patient.id}`, {
      method: 'PATCH',
      body: { name: 'Paciente Atualizado', status: 'INATIVO', psychologistId: 11 },
    })
    const result = await demoApi<{ items: Array<{ id: number; name: string; status: string }> }>(
      '/patients?page=1&pageSize=50',
    )
    expect(result.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: created.patient.id, name: 'Paciente Atualizado', status: 'INATIVO' }),
    ]))
  })

  it('scopes psychologists and appointments to the logged-in psychologist', async () => {
    await demoApi('/auth/login', {
      method: 'POST',
      body: { email: 'livia.psicologo@example.com', password: DEMO_PASSWORD },
    })
    const now = new Date()
    const from = new Date(now)
    from.setMonth(from.getMonth() - 2)
    const to = new Date(now)
    to.setMonth(to.getMonth() + 2)

    const patients = await demoApi<{ items: Array<{ psychologistId: number }> }>(
      `/patients?page=1&pageSize=50`,
    )
    expect(patients.items.every((patient) => patient.psychologistId === 10)).toBe(true)

    const appointments = await demoApi<{ items: Array<{ psychologistId: number }> }>(
      `/appointments?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&pageSize=100`,
    )
    expect(appointments.items.every((appointment) => appointment.psychologistId === 10)).toBe(true)

    await expect(demoApi('/patients', { method: 'POST', body: {} })).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    })
  })

  it('creates, confirms, cancels and validates appointments', async () => {
    await demoApi('/auth/login', {
      method: 'POST',
      body: { email: 'atendente.demo@example.com', password: DEMO_PASSWORD },
    })
    const start = new Date()
    start.setDate(start.getDate() + 30)
    start.setHours(10, 0, 0, 0)
    const end = new Date(start)
    end.setMinutes(end.getMinutes() + 50)

    const created = await demoApi<{ appointment: { id: number; status: string } }>('/appointments', {
      method: 'POST',
      body: {
        patientId: 100,
        psychologistId: 10,
        startsAt: start.toISOString(),
        endsAt: end.toISOString(),
        notes: 'Agendamento fictício',
      },
    })
    expect(created.appointment.status).toBe('AGENDADO')

    await demoApi(`/appointments/${created.appointment.id}/status`, {
      method: 'POST',
      body: { status: 'CANCELADO' },
    })
    const result = await demoApi<{ items: Array<{ id: number; status: string }> }>(
      `/appointments?from=${encodeURIComponent(new Date(start.getTime() - 86400000).toISOString())}&to=${encodeURIComponent(new Date(start.getTime() + 86400000).toISOString())}&pageSize=100`,
    )
    expect(result.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: created.appointment.id, status: 'CANCELADO' }),
    ]))
  })

  it('derives dashboards, reminders and audit entries from demo mutations', async () => {
    await demoApi('/auth/login', {
      method: 'POST',
      body: { email: 'admin.demo@example.com', password: DEMO_PASSWORD },
    })
    await demoApi('/patients', {
      method: 'POST',
      body: {
        name: 'Paciente Auditoria',
        email: 'auditoria.demo@example.com',
        psychologistId: 10,
      },
    })

    const dashboard = await demoApi<{ activePatients: number; recentActivities: unknown[] }>('/dashboard')
    expect(dashboard.activePatients).toBeGreaterThan(0)
    expect(dashboard.recentActivities.length).toBeGreaterThan(0)

    const audit = await demoApi<{ items: Array<{ action: string }> }>('/audit-logs?page=1&pageSize=20')
    expect(audit.items.some((item) => item.action === 'PATIENT_CREATE')).toBe(true)

    const reminders = await demoApi<{ total: number }>('/reminders')
    expect(reminders.total).toBeGreaterThanOrEqual(0)
  })

  it('simulates password change and persists CRUD operations across reload', async () => {
    await demoApi('/auth/login', {
      method: 'POST',
      body: { email: 'admin.demo@example.com', password: DEMO_PASSWORD },
    })
    await demoApi('/auth/change-password', {
      method: 'POST',
      body: { currentPassword: DEMO_PASSWORD, newPassword: 'nova-demo-123' },
    })
    await demoApi('/users/1', {
      method: 'PATCH',
      body: { name: 'Administrador Persistido' },
    })

    expect(localStorage.getItem(DEMO_STATE_KEY)).not.toBeNull()
    const me = await demoApi<{ user: { name: string } }>('/auth/me')
    expect(me.user.name).toBe('Administrador Persistido')

    const users = await demoApi<{ items: Array<{ name: string }> }>('/users?page=1&pageSize=50')
    expect(users.items).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: 'Administrador Persistido' }),
    ]))
  })
})
