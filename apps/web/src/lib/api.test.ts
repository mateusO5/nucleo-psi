import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { api, isDemoModeEnabled } from './api'
import { DEMO_PASSWORD, DEMO_SESSION_KEY } from '../demo/api'
import { DEMO_STATE_KEY, resetDemoState } from '../demo/store'

describe('API environment selection', () => {
  beforeEach(() => {
    localStorage.clear()
    resetDemoState()
    vi.unstubAllGlobals()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('defaults to the real API when DEMO mode is absent', () => {
    vi.stubEnv('VITE_DEMO_MODE', '')

    expect(isDemoModeEnabled()).toBe(false)
  })

  it('uses fetch in real API mode', async () => {
    vi.stubEnv('VITE_DEMO_MODE', 'false')
    vi.stubEnv('VITE_API_URL', 'http://api.example.test/api')
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ user: { id: 1, name: 'Real', email: 'real@example.com', role: 'ADMIN' } }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await api('/auth/me')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe('http://api.example.test/api/auth/me')
  })

  it('uses the demo adapter without calling fetch', async () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await api('/auth/login', {
      method: 'POST',
      body: { email: 'admin.demo@example.com', password: DEMO_PASSWORD },
    })
    await api('/auth/me')

    expect(fetchMock).not.toHaveBeenCalled()
    expect(localStorage.getItem(DEMO_SESSION_KEY)).not.toBeNull()
  })

  it('restores and clears the demo session across api calls', async () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    vi.stubGlobal('fetch', vi.fn())

    await api('/auth/login', {
      method: 'POST',
      body: { email: 'atendente.demo@example.com', password: DEMO_PASSWORD },
    })
    await expect(api('/auth/me')).resolves.toMatchObject({
      user: { role: 'ATENDENTE' },
    })
    await api('/auth/logout', { method: 'POST' })
    await expect(api('/auth/me')).rejects.toMatchObject({ status: 401 })
  })

  it('keeps demo state in the dedicated localStorage namespace', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    resetDemoState()

    expect(localStorage.getItem(DEMO_STATE_KEY)).not.toBeNull()
  })
})
