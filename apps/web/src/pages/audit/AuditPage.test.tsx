import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../components/ui/ToastProvider'
import { api } from '../../lib/api'
import type { AuditResponse, UsersResponse } from '../../types'
import AuditPage from './AuditPage'

vi.mock('../../lib/api', () => ({ ApiError: class ApiError extends Error {}, api: vi.fn() }))

const apiMock = vi.mocked(api)
const auditResponse: AuditResponse = {
  items: [{
    id: 7,
    userId: 1,
    action: 'APPOINTMENT_CREATE',
    entity: 'Appointment',
    entityId: 10,
    createdAt: '2026-10-26T12:00:00.000Z',
    user: { name: 'Admin', email: 'admin@example.com' },
  }],
  total: 1,
  page: 1,
  pageSize: 20,
}
const usersResponse: UsersResponse = {
  items: [{ id: 1, name: 'Admin', email: 'admin@example.com', role: 'ADMIN', status: 'ATIVO' }],
  total: 1,
  page: 1,
  pageSize: 50,
}

describe('AuditPage', () => {
  beforeEach(() => {
    apiMock.mockReset()
    apiMock.mockImplementation(async (path) => String(path).startsWith('/users') ? usersResponse : auditResponse)
  })

  it('lista eventos auditados e aplica filtros', async () => {
    render(<ToastProvider><AuditPage /></ToastProvider>)
    expect(await screen.findByText('appointment create')).toBeTruthy()
    const table = within(screen.getByRole('table'))
    expect(table.getByText('Admin')).toBeTruthy()
    expect(table.getByText('Atendimento #10')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('Ação'), { target: { value: 'login' } })
    fireEvent.change(screen.getByLabelText('Entidade'), { target: { value: 'User' } })
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }))
    await waitFor(() => expect(apiMock).toHaveBeenLastCalledWith('/audit-logs?page=1&action=LOGIN&entity=User'))
  })
})
