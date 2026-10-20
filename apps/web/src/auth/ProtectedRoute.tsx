import { Navigate, Outlet } from 'react-router-dom'
import type { Role } from '../types'
import { useAuth } from './auth-context'

// Sem `roles`, basta estar autenticado. Com `roles`, o perfil precisa estar na lista.
export function ProtectedRoute({ roles }: { roles?: Role[] }) {
  const { user, loading } = useAuth()

  if (loading) return <p className="p-8 text-slate-500">Carregando...</p>
  if (!user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/acesso-negado" replace />

  return <Outlet />
}
