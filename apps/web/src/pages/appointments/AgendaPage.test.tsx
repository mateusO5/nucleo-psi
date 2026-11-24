import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '../../auth/auth-context'
import { ToastProvider } from '../../components/ui/ToastProvider'
import { api } from '../../lib/api'
import type { Appointment, AppointmentsResponse, PatientsResponse, PsychologistsResponse } from '../../types'
import AgendaPage from './AgendaPage'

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
const appointments: AppointmentsResponse = { items: [appointment], total: 1, page: 1, pageSize: 50 }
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
const psychologists: PsychologistsResponse = {
  items: [{ id: 10, userId: 2, crp: 'CRP 06/11111', specialty: null, phone: null, bio: null, user: { id: 2, name: 'Ana Souza', email: 'ana@example.com', status: 'ATIVO' } }],
  total: 1,
  page: 1,
  pageSize: 50,
}

function renderPage(initialEntry = '/agenda') {
  return render(<MemoryRouter initialEntries={[initialEntry]}><ToastProvider><AgendaPage /></ToastProvider></MemoryRouter>)
}

describe('AgendaPage', () => {
  beforeEach(() => {
    apiMock.mockReset()
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'ADMIN' },
      loading: false,
      login: vi.fn(),
      logout: vi.fn(),
    })
    apiMock.mockImplementation(async (path) => {
      if (path.startsWith('/appointments?')) return appointments
      if (path.startsWith('/patients?')) return patients
      if (path.startsWith('/psychologists?')) return psychologists
      return { appointment }
    })
  })

  it('exibe atendimentos em visão de dia e filtra por semana', async () => {
    renderPage()
    expect(await screen.findByText('Psicólogo: Ana Souza')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Semana' }))

    await waitFor(() => expect(apiMock.mock.calls.some(([path]) => String(path).startsWith('/appointments?') && String(path).includes('from='))).toBe(true))
    expect(screen.getByRole('button', { name: 'Novo agendamento' })).toBeTruthy()
  })

  it('abre a edição do agendamento pela agenda', async () => {
    renderPage()
    await screen.findByText('Psicólogo: Ana Souza')
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }))
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('cadastra um agendamento com paciente e horário selecionados', async () => {
    renderPage()
    await screen.findByText('Psicólogo: Ana Souza')
    fireEvent.click(screen.getByRole('button', { name: 'Novo agendamento' }))
    const dialog = screen.getByRole('dialog')
    await waitFor(() => expect(within(dialog).getByRole('option', { name: 'Carla Mendes' })).toBeTruthy())
    fireEvent.change(within(dialog).getByLabelText('Paciente'), { target: { value: '30' } })
    fireEvent.change(within(dialog).getByLabelText('Início'), { target: { value: '2026-10-27T09:00' } })
    fireEvent.change(within(dialog).getByLabelText('Término'), { target: { value: '2026-10-27T10:00' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/appointments', {
      method: 'POST',
      body: {
        patientId: 30,
        psychologistId: 10,
        startsAt: new Date('2026-10-27T09:00').toISOString(),
        endsAt: new Date('2026-10-27T10:00').toISOString(),
        notes: null,
      },
    }))
  })

  it('abre o cadastro ao receber o atalho do painel de atendimento', async () => {
    renderPage('/agenda?novo=1')

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Novo agendamento')).toBeTruthy()
  })
})
