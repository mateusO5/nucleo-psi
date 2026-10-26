import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '../../auth/auth-context'
import { ToastProvider } from '../../components/ui/ToastProvider'
import { api } from '../../lib/api'
import type { Appointment, AppointmentsResponse, PatientsResponse } from '../../types'
import PsychologistPracticePage from './PsychologistPracticePage'

vi.mock('../../auth/auth-context', () => ({ useAuth: vi.fn() }))
vi.mock('../../lib/api', () => ({ ApiError: class ApiError extends Error {}, api: vi.fn() }))

const apiMock = vi.mocked(api)
const appointment: Appointment = {
  id: 5,
  patientId: 30,
  psychologistId: 10,
  startsAt: '2026-10-27T12:00:00.000Z',
  endsAt: '2026-10-27T13:00:00.000Z',
  status: 'AGENDADO',
  notes: null,
  confirmedById: null,
  confirmedAt: null,
  patient: { id: 30, name: 'Carla Mendes', status: 'ATIVO', psychologistId: 10 },
  psychologist: { id: 10, crp: 'CRP 06/11111', user: { id: 2, name: 'Ana Souza', email: 'ana@example.com' } },
}
const patients: PatientsResponse = {
  items: [{
    id: 30,
    name: 'Carla Mendes',
    email: null,
    phone: null,
    birthDate: null,
    status: 'ATIVO',
    psychologistId: 10,
    psychologist: { id: 10, crp: 'CRP 06/11111', user: { id: 2, name: 'Ana Souza', email: 'ana@example.com' } },
  }],
  total: 1,
  page: 1,
  pageSize: 50,
}
const appointments: AppointmentsResponse = { items: [appointment], total: 1, page: 1, pageSize: 100 }

describe('PsychologistPracticePage', () => {
  beforeEach(() => {
    apiMock.mockReset()
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 2, name: 'Ana Souza', email: 'ana@example.com', role: 'PSICOLOGO' },
      loading: false,
      login: vi.fn(),
      logout: vi.fn(),
    })
    apiMock.mockImplementation(async (path) => String(path).startsWith('/patients') ? patients : appointments)
  })

  it('lista os próprios pacientes e permite confirmar atendimentos', async () => {
    render(<ToastProvider><PsychologistPracticePage /></ToastProvider>)
    expect(await screen.findAllByText('Carla Mendes')).toHaveLength(2)
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/appointments/5/status', {
      method: 'POST',
      body: { status: 'CONFIRMADO' },
    }))
  })
})
