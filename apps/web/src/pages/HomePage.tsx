import { useAuth } from '../auth/auth-context'

export default function HomePage() {
  const { user } = useAuth()
  return <h1 className="text-2xl font-semibold text-slate-800">Olá, {user?.name}!</h1>
}
