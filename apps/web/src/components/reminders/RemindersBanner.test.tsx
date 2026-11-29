import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../../auth/auth-context'
import { api } from '../../lib/api'
import type { Role } from '../../types'
import { ToastProvider } from '../ui/ToastProvider'
import { RemindersBanner } from './RemindersBanner'

vi.mock('../../lib/api', () => ({ ApiError: class ApiError extends Error {}, api: vi.fn() }))
const apiMock = vi.mocked(api)

const now = Date.now()
const reminders = {
  items: [
    {
      id: 42,
      startsAt: new Date(now).toISOString(),
      endsAt: new Date(now + 50 * 60 * 1000).toISOString(),
      patient: { name: 'Paciente de teste' },
      psychologist: { user: { name: 'Psicóloga de teste' } },
    },
    {
      id: 43,
      startsAt: new Date(now + 24 * 60 * 60 * 1000).toISOString(),
      endsAt: new Date(now + 25 * 60 * 60 * 1000).toISOString(),
      patient: { name: 'Outro paciente' },
      psychologist: { user: { name: 'Psicóloga de teste' } },
    },
  ],
  today: 1,
  tomorrow: 1,
  total: 2,
}

function renderAs(role: Role) {
  const user = { id: 1, name: 'Maria', email: 'm@x.com', role }
  return render(
    <MemoryRouter>
      <ToastProvider>
        <AuthContext.Provider value={{ user, loading: false, login: async () => {}, logout: async () => {} }}>
          <RemindersBanner />
        </AuthContext.Provider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

describe('RemindersBanner', () => {
  beforeEach(() => {
    apiMock.mockReset()
    apiMock.mockResolvedValue(reminders)
  })

  it('resume os atendimentos aguardando confirmação', async () => {
    renderAs('ADMIN')
    expect(await screen.findByText('2 atendimentos aguardando confirmação')).toBeTruthy()
    expect(screen.getByText('1 hoje · 1 amanhã')).toBeTruthy()
    expect(screen.getByText('Paciente de teste')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Confirmar atendimento/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Abrir agenda' }).getAttribute('href')).toBe('/agenda')
  })

  it('psicólogo confirma pelo próprio aviso', async () => {
    renderAs('PSICOLOGO')
    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar atendimento de Paciente de teste' }))
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/appointments/42/status', {
        method: 'POST',
        body: { status: 'CONFIRMADO' },
      }),
    )
  })

  it('não exibe nada quando não há pendências', async () => {
    apiMock.mockResolvedValue({ items: [], today: 0, tomorrow: 0, total: 0 })
    const { container } = renderAs('ADMIN')
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/reminders'))
    expect(container.textContent).toBe('')
  })
})
