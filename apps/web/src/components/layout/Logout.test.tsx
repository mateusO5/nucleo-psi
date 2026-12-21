import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthProvider } from '../../auth/AuthProvider'
import { ProtectedRoute } from '../../auth/ProtectedRoute'
import { DEMO_PASSWORD, DEMO_SESSION_KEY } from '../../demo/api'
import { loadDemoState, resetDemoState, updateDemoState } from '../../demo/store'
import LoginPage from '../../pages/LoginPage'
import { api } from '../../lib/api'
import { ToastProvider } from '../ui/ToastProvider'
import { Layout } from './Layout'

const demoProfiles = [
  {
    email: 'admin.demo@example.com',
    nextProfile: 'Psicólogo',
    nextRole: 'PSICOLOGO',
  },
  {
    email: 'livia.psicologo@example.com',
    nextProfile: 'Atendente',
    nextRole: 'ATENDENTE',
  },
  {
    email: 'atendente.demo@example.com',
    nextProfile: 'Administrador',
    nextRole: 'ADMIN',
  },
] as const
let fetchMock: ReturnType<typeof vi.fn>

function DemoApp() {
  return (
    <AuthProvider>
      <MemoryRouter initialEntries={['/']}>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route index element={<p>Conteúdo protegido</p>} />
              </Route>
            </Route>
          </Routes>
        </ToastProvider>
      </MemoryRouter>
    </AuthProvider>
  )
}

describe('DEMO logout flow', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_DEMO_MODE', 'true')
    localStorage.clear()
    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    resetDemoState()
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it.each(demoProfiles)(
    'logs out $email, protects routes, preserves demo data, and allows another profile',
    async ({ email, nextProfile, nextRole }) => {
      await api('/auth/login', {
        method: 'POST',
        body: { email, password: DEMO_PASSWORD },
      })

      const changedName = `Paciente preservado após logout de ${email}`
      updateDemoState((current) => ({
        ...current,
        patients: current.patients.map((patient, index) =>
          index === 0 ? { ...patient, name: changedName } : patient,
        ),
        appointments: current.appointments.map((appointment) =>
          appointment.patientId === current.patients[0]?.id
            ? { ...appointment, patient: { ...appointment.patient, name: changedName } }
            : appointment,
        ),
      }))
      const patientsBeforeLogout = loadDemoState().patients
      const appointmentsBeforeLogout = loadDemoState().appointments

      render(<DemoApp />)
      expect(await screen.findByText('Conteúdo protegido')).toBeTruthy()
      fireEvent.click(screen.getByRole('button', { name: 'Sair' }))

      expect(await screen.findByRole('heading', { name: 'Bem-vindo de volta' })).toBeTruthy()
      expect(localStorage.getItem(DEMO_SESSION_KEY)).toBeNull()
      expect(loadDemoState().patients).toEqual(patientsBeforeLogout)
      expect(loadDemoState().appointments).toEqual(appointmentsBeforeLogout)
      expect(screen.queryByText('Conteúdo protegido')).toBeNull()
      expect(fetchMock).not.toHaveBeenCalled()

      fireEvent.click(screen.getByRole('button', { name: nextProfile }))
      await screen.findByText('Conteúdo protegido')
      await expect(api<{ user: { role: string } }>('/auth/me')).resolves.toMatchObject({
        user: { role: nextRole },
      })
      expect(await screen.findByText('Conteúdo protegido')).toBeTruthy()
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )
})
