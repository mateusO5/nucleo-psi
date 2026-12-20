import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/auth-context'
import { ApiError } from '../lib/api'
import LoginPage from './LoginPage'

function renderLogin(login: (email: string, password: string) => Promise<void>) {
  return render(
    <AuthContext.Provider value={{ user: null, loading: false, login, logout: async () => {} }}>
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

function submit() {
  fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'ana@nucleopsi.com' } })
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'senha123' } })
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))
}

describe('LoginPage', () => {
  it('envia e-mail e senha informados', async () => {
    const login = vi.fn().mockResolvedValue(undefined)
    renderLogin(login)
    submit()
    await waitFor(() => expect(login).toHaveBeenCalledWith('ana@nucleopsi.com', 'senha123'))
  })

  it('exibe a mensagem de erro da API', async () => {
    const login = vi.fn().mockRejectedValue(new ApiError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos'))
    renderLogin(login)
    submit()
    expect((await screen.findByRole('alert')).textContent).toBe('E-mail ou senha inválidos')
  })

  it('exibe os acessos fictícios somente no modo DEMO', async () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    const login = vi.fn().mockResolvedValue(undefined)
    renderLogin(login)

    fireEvent.click(screen.getByRole('button', { name: 'Administrador' }))
    await waitFor(() =>
      expect(login).toHaveBeenCalledWith('admin.demo@example.com', 'demo123'),
    )
  })
})
