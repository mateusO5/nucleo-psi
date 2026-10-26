import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuth } from '../../auth/auth-context'
import { ToastProvider } from '../../components/ui/ToastProvider'
import { api } from '../../lib/api'
import type { PsychologistsResponse } from '../../types'
import PsychologistsPage from './PsychologistsPage'

vi.mock('../../auth/auth-context', () => ({ useAuth: vi.fn() }))
vi.mock('../../lib/api', () => ({ ApiError: class ApiError extends Error {}, api: vi.fn() }))

const apiMock = vi.mocked(api)
const response: PsychologistsResponse = {
  items: [{
    id: 10,
    userId: 2,
    crp: 'CRP 06/11111',
    specialty: 'Psicologia Clínica',
    phone: null,
    bio: null,
    user: { id: 2, name: 'Ana Souza', email: 'ana@example.com', status: 'ATIVO' },
  }],
  total: 1,
  page: 1,
  pageSize: 10,
}

describe('PsychologistsPage', () => {
  beforeEach(() => {
    apiMock.mockReset()
    vi.mocked(useAuth).mockReturnValue({
      user: { id: 1, name: 'Admin', email: 'admin@example.com', role: 'ADMIN' },
      loading: false,
      login: vi.fn(),
      logout: vi.fn(),
    })
    apiMock.mockResolvedValue(response)
  })

  it('lista psicólogos e permite cadastrar um novo perfil', async () => {
    render(<ToastProvider><PsychologistsPage /></ToastProvider>)
    expect(await screen.findByText('Ana Souza')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Novo psicólogo' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Nome'), { target: { value: 'Bia Costa' } })
    fireEvent.change(within(dialog).getByLabelText('E-mail'), { target: { value: 'bia@example.com' } })
    fireEvent.change(within(dialog).getByLabelText('Senha inicial'), { target: { value: 'senha1234' } })
    fireEvent.change(within(dialog).getByLabelText('CRP'), { target: { value: 'CRP 06/22222' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/psychologists', {
      method: 'POST',
      body: {
        name: 'Bia Costa',
        email: 'bia@example.com',
        crp: 'CRP 06/22222',
        specialty: null,
        phone: null,
        bio: null,
        password: 'senha1234',
      },
    }))
  })
})
