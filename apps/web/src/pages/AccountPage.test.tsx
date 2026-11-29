import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/auth-context'
import { ToastProvider } from '../components/ui/ToastProvider'
import { api } from '../lib/api'
import AccountPage from './AccountPage'

vi.mock('../lib/api', () => ({
  ApiError: class ApiError extends Error {},
  api: vi.fn(),
}))

const apiMock = vi.mocked(api)

function renderPage() {
  return render(
    <AuthContext.Provider
      value={{
        user: { id: 1, name: 'Ana Souza', email: 'ana@nucleopsi.com', role: 'PSICOLOGO' },
        loading: false,
        login: async () => {},
        logout: async () => {},
      }}
    >
      <ToastProvider>
        <AccountPage />
      </ToastProvider>
    </AuthContext.Provider>,
  )
}

function fill(current: string, next: string, confirmation: string) {
  fireEvent.change(screen.getByLabelText('Senha atual'), { target: { value: current } })
  fireEvent.change(screen.getByLabelText('Nova senha'), { target: { value: next } })
  fireEvent.change(screen.getByLabelText('Confirmar nova senha'), { target: { value: confirmation } })
  fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }))
}

describe('AccountPage', () => {
  beforeEach(() => {
    apiMock.mockReset()
    apiMock.mockResolvedValue(undefined)
  })

  it('envia a troca de senha para a API', async () => {
    renderPage()
    fill('senha123', 'novaSenha456', 'novaSenha456')
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/auth/change-password', {
        method: 'POST',
        body: { currentPassword: 'senha123', newPassword: 'novaSenha456' },
      }),
    )
  })

  it('valida confirmação e tamanho antes de chamar a API', async () => {
    renderPage()
    fill('senha123', 'novaSenha456', 'outraSenha789')
    expect((await screen.findByRole('alert')).textContent).toContain('confirmação')

    fill('senha123', 'curta', 'curta')
    await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('8 caracteres'))
    expect(apiMock).not.toHaveBeenCalled()
  })
})
