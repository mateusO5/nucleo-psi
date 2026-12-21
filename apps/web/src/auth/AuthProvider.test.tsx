import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthProvider } from './AuthProvider'
import { useAuth } from './auth-context'
import { DEMO_SESSION_KEY } from '../demo/api'
import { restoreDemoInitialData } from '../demo/reset'
import { resetDemoState, updateDemoState } from '../demo/store'

function CurrentUser() {
  const { user } = useAuth()
  return <p>{user ? `${user.id}:${user.name}:${user.email}:${user.role}` : 'Desconectado'}</p>
}

function CurrentUserWithLogout() {
  const { user, logout } = useAuth()
  return (
    <>
      <p>{user ? `${user.id}:${user.name}:${user.email}:${user.role}` : 'Desconectado'}</p>
      <button type="button" onClick={() => void logout()}>Encerrar sessão</button>
    </>
  )
}

describe('AuthProvider after demo reset', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    localStorage.clear()
    resetDemoState()
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ userId: 2 }))
    updateDemoState((current) => ({
      ...current,
      users: current.users.map((user) =>
        user.id === 2
          ? { ...user, name: 'Administrador temporário', email: 'admin.temp@example.com', role: 'ADMIN' }
          : user,
      ),
    }))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('refreshes the active user from the restored seed without ending the session', async () => {
    render(
      <AuthProvider>
        <CurrentUser />
      </AuthProvider>,
    )

    expect(await screen.findByText('2:Administrador temporário:admin.temp@example.com:ADMIN')).toBeTruthy()

    restoreDemoInitialData()

    await waitFor(() => {
      expect(screen.getByText('2:Atendente Demonstração:atendente.demo@example.com:ATENDENTE')).toBeTruthy()
    })
    expect(localStorage.getItem(DEMO_SESSION_KEY)).toBe(JSON.stringify({ userId: 2 }))
  })

  it('uses the original API logout when DEMO mode is disabled', async () => {
    vi.stubEnv('VITE_DEMO_MODE', 'false')
    vi.stubEnv('VITE_API_URL', 'http://api.example.test/api')
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        user: { id: 1, name: 'Administrador real', email: 'admin@example.test', role: 'ADMIN' },
      }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    vi.stubGlobal('fetch', fetchMock)

    render(
      <AuthProvider>
        <CurrentUserWithLogout />
      </AuthProvider>,
    )

    expect(await screen.findByText('1:Administrador real:admin@example.test:ADMIN')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar sessão' }))
    expect(await screen.findByText('Desconectado')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1]?.[0]).toBe('http://api.example.test/api/auth/logout')
    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: 'POST',
      credentials: 'include',
    })
  })
})
