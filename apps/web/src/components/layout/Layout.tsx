import { Outlet } from 'react-router-dom'
import { useAuth } from '../../auth/auth-context'
import { roleLabels } from '../../types'
import { Button } from '../ui/Button'
import { useToast } from '../ui/toast-context'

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

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
        <span className="text-lg font-semibold text-teal-700">NúcleoPsi</span>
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
