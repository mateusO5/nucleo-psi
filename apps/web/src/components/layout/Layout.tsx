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
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
        <div className="flex items-center gap-8">
          <span className="text-lg font-semibold text-teal-700">NúcleoPsi</span>
          <nav className="flex gap-4">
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
        <div className="flex items-center gap-4">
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
