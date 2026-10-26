import { useEffect, useState } from 'react'
import { useAuth } from '../auth/auth-context'
import { useToast } from '../components/ui/toast-context'
import { api } from '../lib/api'
import type { DashboardData } from '../types'

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-3xl font-semibold text-teal-700">{value}</p>
    </div>
  )
}

function AdminDashboard() {
  const toast = useToast()
  const [data, setData] = useState<DashboardData | null>(null)

  useEffect(() => {
    api<DashboardData>('/dashboard')
      .then(setData)
      .catch(() => toast('Não foi possível carregar o painel', 'error'))
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!data) return <p className="text-slate-500">Carregando...</p>

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
      <StatCard label="Usuários ativos" value={data.users.ATIVO} />
      <StatCard label="Usuários inativos" value={data.users.INATIVO} />
      <StatCard label="Usuários bloqueados" value={data.users.BLOQUEADO} />
      <StatCard label="Pacientes ativos" value={data.activePatients} />
      <StatCard label="Atendimentos hoje" value={data.appointmentsToday} />
      <StatCard label="Aguardando confirmação" value={data.pendingConfirmation} />
    </div>
  )
}

export default function HomePage() {
  const { user } = useAuth()

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-800">Olá, {user?.name}!</h1>
      {user?.role === 'ADMIN' && <AdminDashboard />}
    </div>
  )
}
