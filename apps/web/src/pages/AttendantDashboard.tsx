import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { useToast } from '../components/ui/toast-context'
import { ApiError, api } from '../lib/api'
import type { AppointmentStatus, AttendantDashboardData } from '../types'

type IconName = 'users' | 'psychologist' | 'calendar' | 'clock' | 'user' | 'plus'

function Icon({ name }: { name: IconName }) {
  const paths: Record<IconName, ReactNode> = {
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    psychologist: <><path d="M12 3a7 7 0 0 0-4 12.7V19h8v-3.3A7 7 0 0 0 12 3Z" /><path d="M9 22h6m-3-6v-4m-3-1 3 1 3-1" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    user: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
    plus: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8m-4-4h8" /></>,
  }

  return (
    <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}

const statusLabels: Record<AppointmentStatus, string> = {
  AGENDADO: 'Agendado',
  CONFIRMADO: 'Confirmado',
  CANCELADO: 'Cancelado',
  REALIZADO: 'Realizado',
  FALTOU: 'Faltou',
}

const statusTones: Record<AppointmentStatus, 'yellow' | 'green' | 'red' | 'blue' | 'gray'> = {
  AGENDADO: 'yellow',
  CONFIRMADO: 'green',
  CANCELADO: 'red',
  REALIZADO: 'blue',
  FALTOU: 'gray',
}

const timeFormatter = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

function StatCard({ title, value, description, icon, tone }: {
  title: string
  value: number
  description: string
  icon: IconName
  tone: string
}) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-600">{title}</p>
        <span className={`rounded-lg p-2 ${tone}`}><Icon name={icon} /></span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-800">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </article>
  )
}

function QuickLink({ to, title, description, icon }: {
  to: string
  title: string
  description: string
  icon: IconName
}) {
  return (
    <Link
      to={to}
      className="group flex min-h-24 items-center gap-3 rounded-xl border border-slate-200 bg-white shadow-sm p-4 transition hover:border-teal-300 hover:bg-teal-50/50 focus:outline-none focus:ring-2 focus:ring-teal-500"
    >
      <span className="rounded-lg bg-teal-50 p-2 text-teal-700 transition group-hover:bg-white"><Icon name={icon} /></span>
      <span>
        <span className="block text-sm font-medium text-slate-800 group-hover:text-teal-800">{title}</span>
        <span className="mt-0.5 block text-xs text-slate-500">{description}</span>
      </span>
    </Link>
  )
}

export default function AttendantDashboard({ name }: { name: string }) {
  const toast = useToast()
  const [data, setData] = useState<AttendantDashboardData | null>(null)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    api<AttendantDashboardData>('/attendant-dashboard')
      .then((result) => {
        if (ignore) return
        setData(result)
        setLoadError('')
      })
      .catch((err) => {
        if (ignore) return
        const message = err instanceof ApiError ? err.message : 'Não foi possível carregar o painel'
        setLoadError(message)
        toast(message, 'error')
      })
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey])

  const today = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full' }).format(new Date())

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-teal-700">Painel de atendimento</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-800">Olá, {name}!</h1>
        <p className="mt-1 text-sm text-slate-600">Acompanhe a agenda e organize os atendimentos da clínica.</p>
        <p className="mt-2 text-sm text-slate-500">{today}</p>
      </div>

      {loadError && !data ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-white p-6 text-center">
          <p className="font-medium text-slate-800">Não foi possível carregar o painel</p>
          <p className="mt-1 text-sm text-slate-600">{loadError}</p>
          <Button className="mt-4" onClick={() => setReloadKey((key) => key + 1)}>Tentar novamente</Button>
        </div>
      ) : !data ? (
        <div role="status" aria-label="Carregando painel de atendimento" className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />)}
          </div>
          <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      ) : (
        <>
          <section aria-labelledby="attendant-summary-heading" className="space-y-3">
            <h2 id="attendant-summary-heading" className="text-lg font-semibold text-slate-800">Resumo da clínica</h2>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatCard title="Pacientes ativos" value={data.activePatients} description="Pacientes em acompanhamento." icon="users" tone="bg-teal-50 text-teal-700" />
              <StatCard title="Psicólogos ativos" value={data.activePsychologists} description="Profissionais disponíveis na clínica." icon="psychologist" tone="bg-cyan-50 text-cyan-700" />
              <StatCard title="Atendimentos hoje" value={data.appointmentsToday} description="Agendamentos não cancelados para hoje." icon="calendar" tone="bg-blue-50 text-blue-700" />
              <StatCard title="Aguardando confirmação" value={data.pendingConfirmation} description="Agendamentos que aguardam confirmação." icon="clock" tone="bg-amber-50 text-amber-700" />
            </div>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <article className="rounded-xl border border-slate-200 bg-white shadow-sm p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-slate-800">Agenda de hoje</h2>
                  <p className="text-sm text-slate-500">{today}</p>
                </div>
                <Link to="/agenda" className="shrink-0 text-sm font-medium text-teal-700 hover:text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500">Ver agenda completa</Link>
              </div>
              {data.todayAppointments.length ? (
                <ul className="divide-y divide-slate-100">
                  {data.todayAppointments.map((appointment) => (
                    <li key={appointment.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="pt-0.5 text-sm font-semibold tabular-nums text-slate-700">{timeFormatter.format(new Date(appointment.startsAt))}</span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-800">{appointment.patient.name}</p>
                          <p className="truncate text-xs text-slate-500">{appointment.psychologist.user.name}</p>
                        </div>
                      </div>
                      <Badge tone={statusTones[appointment.status]}>{statusLabels[appointment.status]}</Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">Nenhum atendimento agendado para hoje.</p>
              )}
            </article>

            <article className="rounded-xl border border-slate-200 bg-white shadow-sm p-5">
              <h2 className="text-lg font-semibold text-slate-800">Acesso rápido</h2>
              <p className="mb-4 text-sm text-slate-500">Acesse os principais fluxos da clínica.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <QuickLink to="/pacientes?novo=1" title="Novo paciente" description="Cadastrar paciente na clínica." icon="plus" />
                <QuickLink to="/agenda?novo=1" title="Novo agendamento" description="Organizar um atendimento." icon="calendar" />
                <QuickLink to="/pacientes" title="Buscar pacientes" description="Consultar os cadastros existentes." icon="users" />
                <QuickLink to="/psicologos" title="Psicólogos" description="Consultar profissionais da clínica." icon="user" />
              </div>
            </article>
          </section>
        </>
      )}
    </div>
  )
}
