import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import type { Role } from '../types'
import { AuthContext, type AuthContextValue } from './auth-context'
import { ProtectedRoute } from './ProtectedRoute'

function renderAt(auth: Partial<AuthContextValue>, roles?: Role[]) {
  const value = { user: null, loading: false, login: async () => {}, logout: async () => {}, ...auth }
  return render(
    <AuthContext.Provider value={value}>
      <MemoryRouter initialEntries={['/privada']}>
        <Routes>
          <Route path="/login" element={<p>tela de login</p>} />
          <Route path="/acesso-negado" element={<p>acesso negado</p>} />
          <Route element={<ProtectedRoute roles={roles} />}>
            <Route path="/privada" element={<p>conteúdo privado</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

const psicologo = { id: 1, name: 'Ana', email: 'ana@x.com', role: 'PSICOLOGO' as const }

describe('ProtectedRoute', () => {
  it('redireciona visitante para o login', () => {
    renderAt({ user: null })
    expect(screen.getByText('tela de login')).toBeTruthy()
  })

  it('mostra carregando enquanto restaura a sessão', () => {
    renderAt({ loading: true })
    expect(screen.getByText('Carregando...')).toBeTruthy()
  })

  it('libera usuário autenticado', () => {
    renderAt({ user: psicologo })
    expect(screen.getByText('conteúdo privado')).toBeTruthy()
  })

  it('libera perfil permitido', () => {
    renderAt({ user: psicologo }, ['PSICOLOGO', 'ADMIN'])
    expect(screen.getByText('conteúdo privado')).toBeTruthy()
  })

  it('nega perfil não permitido', () => {
    renderAt({ user: psicologo }, ['ADMIN'])
    expect(screen.getByText('acesso negado')).toBeTruthy()
  })
})
