import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '../../auth/auth-context'
import { ToastProvider } from '../../components/ui/ToastProvider'
import { api } from '../../lib/api'
import type { Patient, PsychologistsResponse } from '../../types'
import PatientsPage from './PatientsPage'

vi.mock('../../auth/auth-context', () => ({ useAuth: vi.fn() }))
vi.mock('../../lib/api', () => ({ ApiError: class ApiError extends Error {}, api: vi.fn() }))

const apiMock = vi.mocked(api)
const patient: Patient = {
  id: 4,
  name: 'Carla Mendes',
  email: 'carla@example.com',
  phone: '11999999999',
  birthDate: null,
  status: 'ATIVO',
  psychologistId: 10,
  psychologist: {
    id: 10,
    crp: 'CRP 06/11111',
    user: { id: 2, name: 'Ana Souza', email: 'ana@example.com' },
  },
}
const psychologists: PsychologistsResponse = {
  items: [{ id: 10, userId: 2, crp: 'CRP 06/11111', specialty: null, phone: null, bio: null, user: { ...patient.psychologist.user, status: 'ATIVO' } }],
  total: 1,
  page: 1,
  pageSize: 50,
}

function renderPage(initialEntry = '/pacientes') {
  return render(<MemoryRouter initialEntries={[initialEntry]}><ToastProvider><PatientsPage /></ToastProvider></MemoryRouter>)
}

describe('PatientsPage', () => {
  beforeEach(() => {
    apiMock.mockReset()
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'ADMIN' },
      loading: false,
      login: vi.fn(),
      logout: vi.fn(),
    })
    apiMock.mockImplementation(async (path) => {
      if (path.startsWith('/psychologists')) return psychologists
      return { items: [patient], total: 1, page: 1, pageSize: 10 }
    })
  })

  it('lista pacientes e identifica o psicólogo responsável', async () => {
    renderPage()
    expect(await screen.findByText('Carla Mendes')).toBeTruthy()
    const table = within(screen.getByRole('table'))
    expect(table.getByText('Ana Souza')).toBeTruthy()
    expect(table.getByText('Ativo')).toBeTruthy()
  })

  it('cadastra paciente com vínculo selecionado', async () => {
    renderPage()
    await screen.findByText('Carla Mendes')
    fireEvent.click(screen.getByRole('button', { name: 'Novo paciente' }))
    const dialog = screen.getByRole('dialog')
    await waitFor(() => expect(within(dialog).getByRole('option', { name: /Ana Souza/ })).toBeTruthy())
    fireEvent.change(within(dialog).getByLabelText('Nome'), { target: { value: 'Diego Alves' } })
    fireEvent.change(within(dialog).getByLabelText('Psicólogo responsável'), { target: { value: '10' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/patients', {
      method: 'POST',
      body: {
        name: 'Diego Alves',
        email: '',
        phone: '',
        birthDate: '',
        psychologistId: 10,
      },
    }))
  })

  it('abre o cadastro ao receber o atalho do painel de atendimento', async () => {
    renderPage('/pacientes?novo=1')

    expect(await screen.findByRole('dialog')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Novo paciente' })).toBeTruthy()
  })
})
