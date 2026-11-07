import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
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
    <MemoryRouter>
      <ToastProvider>
        <AuthContext.Provider value={{ user, loading: false, login: async () => {}, logout: async () => {} }}>
          <HomePage />
        </AuthContext.Provider>
      </ToastProvider>
    </MemoryRouter>,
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
      todayAppointments: [{
        id: 1,
        startsAt: '2026-10-27T12:00:00.000Z',
        status: 'CONFIRMADO',
        patient: { name: 'Paciente de teste' },
        psychologist: { user: { name: 'Psicóloga de teste' } },
      }],
      recentActivities: [{
        id: 1,
        description: 'Atendimento confirmado',
        category: 'appointment',
        createdAt: '2026-10-27T11:00:00.000Z',
        user: { name: 'Maria' },
      }],
    })
    renderAs('ADMIN')

    expect(await screen.findByText('Pacientes ativos')).toBeTruthy()
    expect(screen.getByText('Usuários ativos').closest('article')?.querySelector('p.mt-3')?.textContent).toBe('4')
    expect(screen.getByText('Aguardando confirmação').closest('article')?.querySelector('p.mt-3')?.textContent).toBe('5')
    expect(screen.getByText('Paciente de teste')).toBeTruthy()
    expect(screen.getByText('Atendimento confirmado')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver agenda completa' }).getAttribute('href')).toBe('/agenda')
    expect(screen.getByRole('link', { name: 'Consultar auditoria completa' }).getAttribute('href')).toBe('/auditoria')
    expect(screen.getByRole('link', { name: 'Novo usuário' }).getAttribute('href')).toBe('/usuarios')
    expect(screen.getByRole('link', { name: 'Novo paciente' }).getAttribute('href')).toBe('/pacientes')
    expect(screen.getByRole('link', { name: 'Novo agendamento' }).getAttribute('href')).toBe('/agenda')
    expect(screen.getByRole('link', { name: 'Novo psicólogo' }).getAttribute('href')).toBe('/psicologos')
    expect(apiMock).toHaveBeenCalledWith('/dashboard')
  })

  it('apresenta estados vazios para agenda e atividades', async () => {
    apiMock.mockResolvedValue({
      users: { ATIVO: 0, INATIVO: 0, BLOQUEADO: 0 },
      activePatients: 0,
      appointmentsToday: 0,
      pendingConfirmation: 0,
      todayAppointments: [],
      recentActivities: [],
    })
    renderAs('ADMIN')

    expect(await screen.findByText('Nenhum atendimento agendado para hoje.')).toBeTruthy()
    expect(screen.getByText('Ainda não há atividades administrativas recentes.')).toBeTruthy()
  })

  it('outros perfis não consultam o painel administrativo', () => {
    renderAs('PSICOLOGO')
    expect(screen.getByText('Olá, Maria!')).toBeTruthy()
    expect(apiMock).not.toHaveBeenCalled()
  })
})
