import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../auth/auth-context'
import { roleLabels, type Role } from '../../types'
import { Button } from '../ui/Button'
import { useToast } from '../ui/toast-context'

type NavItem = { to: string; label: string; roles?: Role[] }

// Sem `roles`, o item aparece para todos os perfis.
const navItems: NavItem[] = [
  { to: '/', label: 'Início' },
  { to: '/usuarios', label: 'Usuários', roles: ['ADMIN'] },
  { to: '/auditoria', label: 'Auditoria', roles: ['ADMIN'] },
  { to: '/psicologos', label: 'Psicólogos', roles: ['ADMIN', 'ATENDENTE'] },
  { to: '/meu-perfil', label: 'Meu perfil', roles: ['PSICOLOGO'] },
  { to: '/pacientes', label: 'Pacientes', roles: ['ADMIN', 'ATENDENTE', 'PSICOLOGO'] },
  { to: '/agenda', label: 'Agenda', roles: ['ADMIN', 'ATENDENTE', 'PSICOLOGO'] },
  { to: '/minha-agenda', label: 'Minha área', roles: ['PSICOLOGO'] },
]

export function Layout() {
  const { user, logout } = useAuth()
  const toast = useToast()

  async function handleLogout() {
    try {
      await logout()
    } catch {
      toast('Não foi possível encerrar a sessão', 'error')
    }
  }

  const visibleItems = navItems.filter((item) => !item.roles || (user && item.roles.includes(user.role)))

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="flex flex-col gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-8">
          <span className="text-lg font-semibold text-teal-700">NúcleoPsi</span>
          <nav className="flex flex-wrap gap-x-4 gap-y-2">
            {visibleItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `text-sm font-medium ${isActive ? 'text-teal-700' : 'text-slate-600 hover:text-slate-900'}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flex items-center justify-between gap-4 sm:justify-end">
          <span className="text-sm text-slate-600">
            {user?.name} · {user && roleLabels[user.role]}
          </span>
          <Button variant="secondary" onClick={handleLogout}>
            Sair
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-6">
        <Outlet />
      </main>
    </div>
  )
}
