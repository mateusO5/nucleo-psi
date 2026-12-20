import { useEffect, useState, type ReactNode } from 'react'
import { api, isDemoModeEnabled } from '../lib/api'
import { DEMO_DATA_RESTORED_EVENT } from '../demo/reset'
import type { User } from '../types'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  // Restaura a sessão (cookie) ao abrir a aplicação.
  useEffect(() => {
    api<{ user: User }>('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    function refreshUserAfterDemoRestore() {
      if (!isDemoModeEnabled()) return
      api<{ user: User }>('/auth/me')
        .then((data) => setUser(data.user))
        .catch(() => setUser(null))
    }

    window.addEventListener(DEMO_DATA_RESTORED_EVENT, refreshUserAfterDemoRestore)
    return () => window.removeEventListener(DEMO_DATA_RESTORED_EVENT, refreshUserAfterDemoRestore)
  }, [])

  async function login(email: string, password: string) {
    const data = await api<{ user: User }>('/auth/login', { method: 'POST', body: { email, password } })
    setUser(data.user)
  }

  async function logout() {
    await api('/auth/logout', { method: 'POST' })
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>
}
