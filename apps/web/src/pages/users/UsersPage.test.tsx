import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '../../components/ui/ToastProvider'
import { ApiError, api } from '../../lib/api'
import type { UsersResponse } from '../../types'
import UsersPage from './UsersPage'

vi.mock('../../lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../lib/api')>()),
  api: vi.fn(),
}))

const apiMock = vi.mocked(api)

const response: UsersResponse = {
  items: [
    { id: 1, name: 'Admin', email: 'admin@x.com', role: 'ADMIN', status: 'ATIVO' },
    { id: 2, name: 'Ana', email: 'ana@x.com', role: 'PSICOLOGO', status: 'BLOQUEADO' },
  ],
  total: 25,
  page: 1,
  pageSize: 10,
}

function renderPage() {
  return render(
    <ToastProvider>
      <UsersPage />
    </ToastProvider>,
  )
}

describe('UsersPage', () => {
  beforeEach(() => {
    apiMock.mockReset()
    apiMock.mockResolvedValue(response)
  })

  it('lista usuários com perfil e situação', async () => {
    renderPage()
    expect(await screen.findByText('ana@x.com')).toBeTruthy()
    const table = within(screen.getByRole('table'))
    expect(table.getByText('Psicólogo')).toBeTruthy()
    expect(table.getByText('Bloqueado')).toBeTruthy()
    expect(screen.getByText('Página 1 de 3')).toBeTruthy()
  })

  it('aplica filtros ao buscar', async () => {
    renderPage()
    await screen.findByText('ana@x.com')

    fireEvent.change(screen.getByLabelText('Buscar'), { target: { value: 'ana' } })
    fireEvent.change(screen.getByLabelText('Situação'), { target: { value: 'BLOQUEADO' } })
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }))

    await waitFor(() => expect(apiMock).toHaveBeenLastCalledWith('/users?page=1&search=ana&status=BLOQUEADO'))
  })

  it('avança de página', async () => {
    renderPage()
    await screen.findByText('ana@x.com')
    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }))
    await waitFor(() => expect(apiMock).toHaveBeenLastCalledWith('/users?page=2'))
  })

  it('cria novo usuário e recarrega a lista', async () => {
    renderPage()
    await screen.findByText('ana@x.com')

    fireEvent.click(screen.getByRole('button', { name: 'Novo usuário' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Nome'), { target: { value: 'Bia' } })
    fireEvent.change(within(dialog).getByLabelText('E-mail'), { target: { value: 'bia@x.com' } })
    fireEvent.change(within(dialog).getByLabelText('Senha'), { target: { value: 'senha1234' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }))

    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/users', {
        method: 'POST',
        body: { name: 'Bia', email: 'bia@x.com', password: 'senha1234', role: 'ATENDENTE' },
      }),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('edita a situação sem enviar senha em branco', async () => {
    renderPage()
    await screen.findByText('ana@x.com')

    fireEvent.click(screen.getAllByRole('button', { name: 'Editar' })[1])
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Situação'), { target: { value: 'ATIVO' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar' }))

    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith('/users/2', {
        method: 'PATCH',
        body: { name: 'Ana', email: 'ana@x.com', role: 'PSICOLOGO', status: 'ATIVO' },
      }),
    )
  })

  it('mostra o erro da API no formulário', async () => {
    renderPage()
    await screen.findByText('ana@x.com')

    apiMock.mockRejectedValueOnce(new ApiError(409, 'LAST_ADMIN', 'Deve existir ao menos um administrador ativo'))
    fireEvent.click(screen.getAllByRole('button', { name: 'Editar' })[0])
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Salvar' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Deve existir ao menos um administrador ativo')
    expect(screen.getByRole('dialog')).toBeTruthy()
  })
})
