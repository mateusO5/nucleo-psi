import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthContext } from '../../auth/auth-context'
import { DEMO_SESSION_KEY } from '../../demo/api'
import {
  DEMO_STATE_KEY,
  DEMO_STORAGE_STATUS_EVENT,
  loadDemoState,
  resetDemoState,
  updateDemoState,
  type DemoStorageStatusDetail,
} from '../../demo/store'
import { ToastProvider } from '../ui/ToastProvider'
import { Layout } from './Layout'

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  api: vi.fn().mockResolvedValue({ items: [], today: 0, tomorrow: 0, total: 0 }),
}))

describe('demo reset in Layout', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    localStorage.clear()
    resetDemoState()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  function renderLayout(logout: () => Promise<void> = async () => {}) {
    return render(
      <AuthContext.Provider value={{
        user: { id: 3, name: 'Lívia Monteiro', email: 'livia.psicologo@example.com', role: 'PSICOLOGO' },
        loading: false,
        login: async () => {},
        logout,
      }}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route element={<Layout />}>
                <Route index element={<p>Conteúdo atual</p>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>,
    )
  }

  it('shows reset only and confirms before restoring demo data', async () => {
    localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ userId: 3 }))
    updateDemoState((current) => ({
      ...current,
      patients: current.patients.map((patient, index) =>
        index === 0 ? { ...patient, name: 'Paciente alterado' } : patient,
      ),
    }))

    renderLayout()

    const resetButtons = await screen.findAllByRole('button', { name: 'Restaurar demonstração' })
    expect(resetButtons.length).toBeGreaterThan(0)

    fireEvent.click(resetButtons[0])
    expect(screen.getByRole('dialog', { name: 'Restaurar demonstração' })).toBeTruthy()
    expect(screen.getByText(/Todas as alterações feitas na demonstração serão perdidas/)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('dialog', { name: 'Restaurar demonstração' })).toBeNull()
    expect(loadDemoState().patients[0].name).toBe('Paciente alterado')

    fireEvent.click(resetButtons[0])
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar dados' }))

    await waitFor(() => {
      expect(loadDemoState().patients[0].name).not.toBe('Paciente alterado')
      expect(localStorage.getItem(DEMO_SESSION_KEY)).toBe(JSON.stringify({ userId: 3 }))
      expect(localStorage.getItem(DEMO_STATE_KEY)).not.toBeNull()
    })
  })

  it('does not show reset controls when demo mode is disabled', () => {
    vi.stubEnv('VITE_DEMO_MODE', 'false')
    renderLayout()

    expect(screen.queryByRole('button', { name: 'Restaurar demonstração' })).toBeNull()
  })

  it('shows the logout action in the desktop sidebar and mobile menu', () => {
    renderLayout()

    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menu' }))

    const mobileMenu = screen.getByRole('dialog', { name: 'Menu' })
    expect(within(mobileMenu).getByRole('button', { name: 'Sair' })).toBeTruthy()
  })

  it('disables logout while it is in progress and ignores repeated clicks', async () => {
    let finishLogout: (() => void) | undefined
    const pendingLogout = new Promise<void>((resolve) => { finishLogout = resolve })
    const logout = vi.fn(() => pendingLogout)
    renderLayout(logout)

    const button = screen.getByRole('button', { name: 'Sair' }) as HTMLButtonElement
    fireEvent.click(button)
    expect(button.disabled).toBe(true)
    fireEvent.click(button)
    expect(logout).toHaveBeenCalledTimes(1)

    finishLogout?.()
    await pendingLogout
  })

  it('shows one warning for failed writes and clears it after storage recovers', async () => {
    renderLayout()
    let failWrites = true
    const originalSetItem = Storage.prototype.setItem
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key, value) {
      if (key === DEMO_STATE_KEY && failWrites) throw new Error('Storage write failed')
      originalSetItem.call(this, key, value)
    })
    const statuses: boolean[] = []
    const onStatusChange = (event: Event) => {
      statuses.push((event as CustomEvent<DemoStorageStatusDetail>).detail.writeFailed)
    }
    window.addEventListener(DEMO_STORAGE_STATUS_EVENT, onStatusChange)

    try {
      const updatePatientName = (name: string) => updateDemoState((current) => ({
        ...current,
        patients: current.patients.map((patient, index) =>
          index === 0 ? { ...patient, name } : patient,
        ),
      }))

      updatePatientName('Primeira alteração local')
      expect(await screen.findByText('As alterações podem não ser preservadas após atualizar a página.')).toBeTruthy()
      updatePatientName('Segunda alteração local')
      expect(screen.getAllByText('As alterações podem não ser preservadas após atualizar a página.')).toHaveLength(1)
      expect(statuses).toEqual([true])

      failWrites = false
      updatePatientName('Gravação recuperada')
      await waitFor(() => {
        expect(screen.queryByText('As alterações podem não ser preservadas após atualizar a página.')).toBeNull()
      })
      expect(statuses).toEqual([true, false])
      expect(loadDemoState().patients[0].name).toBe('Gravação recuperada')
      expect(setItemSpy).toHaveBeenCalled()
    } finally {
      window.removeEventListener(DEMO_STORAGE_STATUS_EVENT, onStatusChange)
    }
  })
})
