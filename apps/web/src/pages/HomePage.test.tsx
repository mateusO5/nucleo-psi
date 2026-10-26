import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/auth-context'
import { ToastProvider } from '../components/ui/ToastProvider'
import { api } from '../lib/api'
import type { Role } from '../types'
import HomePage from './HomePage'

vi.mock('../lib/api', () => ({ api: vi.fn() }))
const apiMock = vi.mocked(api)

function renderAs(role: Role) {
  const user = { id: 1, name: 'Maria', email: 'm@x.com', role }
  return render(
    <ToastProvider>
      <AuthContext.Provider value={{ user, loading: false, login: async () => {}, logout: async () => {} }}>
        <HomePage />
      </AuthContext.Provider>
    </ToastProvider>,
  )
}

describe('HomePage', () => {
  beforeEach(() => apiMock.mockReset())

  it('administrador vê os indicadores', async () => {
    apiMock.mockResolvedValue({
      users: { ATIVO: 4, INATIVO: 2, BLOQUEADO: 1 },
      activePatients: 7,
      appointmentsToday: 3,
      pendingConfirmation: 5,
    })
    renderAs('ADMIN')

    expect(await screen.findByText('Pacientes ativos')).toBeTruthy()
    expect(screen.getByText('Usuários ativos').nextElementSibling?.textContent).toBe('4')
    expect(screen.getByText('Aguardando confirmação').nextElementSibling?.textContent).toBe('5')
    expect(apiMock).toHaveBeenCalledWith('/dashboard')
  })

  it('outros perfis não consultam o painel administrativo', () => {
    renderAs('PSICOLOGO')
    expect(screen.getByText('Olá, Maria!')).toBeTruthy()
    expect(apiMock).not.toHaveBeenCalled()
  })
})
