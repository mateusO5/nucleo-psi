import { fireEvent, render, screen, waitFor } from '@testing-library/react'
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

  it('atendente vê painel operacional, agenda e atalhos para criação', async () => {
    apiMock.mockResolvedValue({
      activePatients: 18,
      activePsychologists: 8,
      appointmentsToday: 4,
      pendingConfirmation: 2,
      todayAppointments: [{
        id: 8,
        startsAt: '2026-11-09T14:00:00.000Z',
        status: 'AGENDADO',
        patient: { name: 'Paciente de hoje' },
        psychologist: { user: { name: 'Psicóloga responsável' } },
      }],
    })
    renderAs('ATENDENTE')

    expect(await screen.findByText('Painel de atendimento')).toBeTruthy()
    expect(screen.getByText('Olá, Maria!')).toBeTruthy()
    expect(screen.getByText('Pacientes ativos').closest('article')?.querySelector('p.mt-3')?.textContent).toBe('18')
    expect(screen.getByText('Psicólogos ativos').closest('article')?.querySelector('p.mt-3')?.textContent).toBe('8')
    expect(screen.getByText('Paciente de hoje')).toBeTruthy()
    expect(screen.getByText('Psicóloga responsável')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Novo paciente Cadastrar paciente na clínica.' }).getAttribute('href')).toBe('/pacientes?novo=1')
    expect(screen.getByRole('link', { name: 'Novo agendamento Organizar um atendimento.' }).getAttribute('href')).toBe('/agenda?novo=1')
    expect(screen.getByRole('link', { name: 'Buscar pacientes Consultar os cadastros existentes.' }).getAttribute('href')).toBe('/pacientes')
    expect(apiMock).toHaveBeenCalledWith('/attendant-dashboard')
  })

  it('psicólogo vê seu painel compartilhado e acessos profissionais', async () => {
    const startsAt = new Date(Date.now() + 60 * 60 * 1000)
    const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000)
    apiMock.mockResolvedValue({
      activePatients: 6,
      appointmentsToday: 2,
      pendingConfirmation: 1,
      appointmentsNextSevenDays: 4,
      todayAppointments: [{
        id: 21,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        status: 'AGENDADO',
        patient: { name: 'Paciente do psicólogo' },
      }],
      pendingAppointments: [{
        id: 21,
        startsAt: startsAt.toISOString(),
        endsAt: endsAt.toISOString(),
        status: 'AGENDADO',
        patient: { name: 'Paciente pendente' },
      }],
      upcomingAppointments: [{
        id: 22,
        startsAt: endsAt.toISOString(),
        endsAt: new Date(endsAt.getTime() + 60 * 60 * 1000).toISOString(),
        status: 'CONFIRMADO',
        patient: { name: 'Próximo paciente' },
      }],
    })
    renderAs('PSICOLOGO')

    expect(await screen.findByText('Painel profissional')).toBeTruthy()
    expect(screen.getByText('Olá, Maria!')).toBeTruthy()
    expect(screen.getByText('Acompanhe seus pacientes e organize sua rotina de atendimentos.')).toBeTruthy()
    expect(screen.getByText('Meus pacientes ativos').closest('article')?.querySelector('p.mt-3')?.textContent).toBe('6')
    expect(screen.getByText('Atendimentos hoje').closest('article')?.querySelector('p.mt-3')?.textContent).toBe('2')
    expect(screen.getByText('Paciente do psicólogo')).toBeTruthy()
    expect(screen.getByText('Paciente pendente')).toBeTruthy()
    expect(screen.getByText('Próximo paciente')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ver minha agenda completa' }).getAttribute('href')).toBe('/agenda')
    expect(screen.getByRole('link', { name: 'Ver todos os pendentes' }).getAttribute('href')).toBe('/minha-agenda')
    expect(screen.getByRole('link', { name: /Meus pacientes/ }).getAttribute('href')).toBe('/pacientes')
    expect(screen.getByRole('link', { name: /Minha agenda/ }).getAttribute('href')).toBe('/agenda')
    expect(screen.getByRole('link', { name: /Meu perfil/ }).getAttribute('href')).toBe('/meu-perfil')
    expect(screen.getByRole('link', { name: /Minha área/ }).getAttribute('href')).toBe('/minha-agenda')
    expect(apiMock).toHaveBeenCalledWith('/psychologist-dashboard')
  })

  it('psicólogo confirma e cancela usando o endpoint de status existente', async () => {
    const startsAt = new Date(Date.now() + 60 * 60 * 1000)
    apiMock.mockResolvedValue({
      activePatients: 1,
      appointmentsToday: 1,
      pendingConfirmation: 1,
      appointmentsNextSevenDays: 1,
      todayAppointments: [],
      pendingAppointments: [{
        id: 42,
        startsAt: startsAt.toISOString(),
        endsAt: new Date(startsAt.getTime() + 60 * 60 * 1000).toISOString(),
        status: 'AGENDADO',
        patient: { name: 'Paciente para ação' },
      }],
      upcomingAppointments: [],
    })
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    renderAs('PSICOLOGO')

    fireEvent.click(await screen.findByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/appointments/42/status', {
      method: 'POST',
      body: { status: 'CONFIRMADO' },
    }))
    await waitFor(() => expect(apiMock.mock.calls.filter(([path]) => path === '/psychologist-dashboard')).toHaveLength(2))

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(confirmSpy).toHaveBeenCalledWith('Deseja cancelar este atendimento?')
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/appointments/42/status', {
      method: 'POST',
      body: { status: 'CANCELADO' },
    }))
    await waitFor(() => expect(apiMock.mock.calls.filter(([path]) => path === '/psychologist-dashboard')).toHaveLength(3))
    confirmSpy.mockRestore()
  })

  it('psicólogo vê estados vazios sem atendimentos próprios', async () => {
    apiMock.mockResolvedValue({
      activePatients: 0,
      appointmentsToday: 0,
      pendingConfirmation: 0,
      appointmentsNextSevenDays: 0,
      todayAppointments: [],
      pendingAppointments: [],
      upcomingAppointments: [],
    })
    renderAs('PSICOLOGO')

    expect(await screen.findByText('Você não possui atendimentos agendados para hoje.')).toBeTruthy()
    expect(screen.getByText('Você não possui atendimentos aguardando confirmação.')).toBeTruthy()
    expect(screen.getByText('Você não possui próximos atendimentos agendados.')).toBeTruthy()
  })
})
