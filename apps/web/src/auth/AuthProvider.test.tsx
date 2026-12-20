import { render, screen, waitFor } from '@testing-library/react'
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
})
