import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import { useToast } from '../components/ui/toast-context'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { ApiError, api } from '../lib/api'
import type { AppointmentStatus, DashboardData, PsychologistDashboardData } from '../types'
import AttendantDashboard from './AttendantDashboard'

type IconName = 'users' | 'user' | 'lock' | 'heart' | 'calendar' | 'clock' | 'alert' | 'clipboard' | 'plus' | 'psychologist' | 'activity'

function Icon({ name, className = 'h-5 w-5' }: { name: IconName; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    user: <><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>,
    lock: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
    heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    alert: <><path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4m0 4h.01" /></>,
    clipboard: <><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 4.5a3 3 0 0 1 6 0H9ZM9 12h6m-6 4h6" /></>,
    plus: <><circle cx="12" cy="12" r="9" /><path d="M12 8v8m-4-4h8" /></>,
    psychologist: <><path d="M12 3a7 7 0 0 0-4 12.7V19h8v-3.3A7 7 0 0 0 12 3Z" /><path d="M9 22h6m-3-6v-4m-3-1 3 1 3-1" /></>,
    activity: <><path d="M3 12h4l3-8 4 16 3-8h4" /></>,
  }

  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}

const appointmentStatusLabels: Record<AppointmentStatus, string> = {
  AGENDADO: 'Agendado',
  CONFIRMADO: 'Confirmado',
  CANCELADO: 'Cancelado',
  REALIZADO: 'Realizado',
  FALTOU: 'Faltou',
}

const appointmentStatusTones: Record<AppointmentStatus, 'yellow' | 'green' | 'red' | 'blue' | 'gray'> = {
  AGENDADO: 'yellow',
  CONFIRMADO: 'green',
  CANCELADO: 'red',
  REALIZADO: 'blue',
  FALTOU: 'gray',
}

const timeFormatter = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
const activityDateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const activityIcons: Record<DashboardData['recentActivities'][number]['category'], IconName> = {
  user: 'user',
  patient: 'heart',
  psychologist: 'psychologist',
  appointment: 'calendar',
}

function StatCard({ label, value, icon, tone }: { label: string; value: number; icon: IconName; tone: string }) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        <span className={`rounded-lg p-2 ${tone}`}><Icon name={icon} /></span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-800">{value}</p>
    </article>
  )
}

function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Carregando painel administrativo" className="space-y-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    </div>
  )
}

function AdminDashboard() {
  const toast = useToast()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    setLoadError('')
    api<DashboardData>('/dashboard')
      .then((result) => {
        if (!ignore) setData(result)
      })
      .catch((err) => {
        if (ignore) return
        const message = err instanceof ApiError ? err.message : 'Não foi possível carregar o painel'
        setLoadError(message)
        toast(message, 'error')
      })
    return () => {
      ignore = true
    }
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey])

  if (!data && loadError) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-white p-6 text-center">
        <p className="font-medium text-slate-800">Não foi possível carregar o painel</p>
        <p className="mt-1 text-sm text-slate-600">{loadError}</p>
        <Button className="mt-4" onClick={() => setReloadKey((key) => key + 1)}>Tentar novamente</Button>
      </div>
    )
  }

  if (!data) return <DashboardSkeleton />

  const pendingItems = [
    {
      title: 'Atendimentos aguardando confirmação',
      description: 'Agendamentos que ainda precisam de confirmação.',
      count: data.pendingConfirmation,
      icon: 'clock' as const,
      tone: 'bg-amber-50 text-amber-700',
      to: '/agenda',
    },
    {
      title: 'Usuários inativos',
      description: 'Contas desativadas na organização.',
      count: data.users.INATIVO,
      icon: 'user' as const,
      tone: 'bg-slate-100 text-slate-600',
      to: '/usuarios',
    },
    {
      title: 'Usuários bloqueados',
      description: 'Contas que precisam de revisão administrativa.',
      count: data.users.BLOQUEADO,
      icon: 'lock' as const,
      tone: 'bg-rose-50 text-rose-700',
      to: '/usuarios',
    },
  ]

  return (
    <div className="space-y-8">
      <section aria-labelledby="indicators-heading" className="space-y-3">
        <h2 id="indicators-heading" className="text-lg font-semibold text-slate-800">Indicadores gerais</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard label="Usuários ativos" value={data.users.ATIVO} icon="users" tone="bg-teal-50 text-teal-700" />
          <StatCard label="Usuários inativos" value={data.users.INATIVO} icon="user" tone="bg-slate-100 text-slate-600" />
          <StatCard label="Usuários bloqueados" value={data.users.BLOQUEADO} icon="lock" tone="bg-rose-50 text-rose-700" />
          <StatCard label="Pacientes ativos" value={data.activePatients} icon="heart" tone="bg-cyan-50 text-cyan-700" />
          <StatCard label="Atendimentos de hoje" value={data.appointmentsToday} icon="calendar" tone="bg-blue-50 text-blue-700" />
          <StatCard label="Aguardando confirmação" value={data.pendingConfirmation} icon="clock" tone="bg-amber-50 text-amber-700" />
        </div>
      </section>

      <section aria-label="Agenda e pendências" className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white shadow-sm p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Agenda de hoje</h2>
              <p className="text-sm text-slate-500">{new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full' }).format(new Date())}</p>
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
                  <Badge tone={appointmentStatusTones[appointment.status]}>{appointmentStatusLabels[appointment.status]}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">Nenhum atendimento agendado para hoje.</p>
          )}
        </article>

        <article className="rounded-xl border border-slate-200 bg-white shadow-sm p-5">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-slate-800">Pendências administrativas</h2>
            <p className="text-sm text-slate-500">Itens que podem exigir atenção da equipe.</p>
          </div>
          <ul className="divide-y divide-slate-100">
            {pendingItems.map((item) => (
              <li key={item.title}>
                <Link to={item.to} className="flex items-center gap-3 rounded-md py-3 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-500">
                  <span className={`rounded-lg p-2 ${item.tone}`}><Icon name={item.icon} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-800">{item.title}</span>
                    <span className="block text-xs text-slate-500">{item.description}</span>
                  </span>
                  <span className="text-lg font-semibold tabular-nums text-slate-700">{item.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section aria-label="Atividades recentes e acesso rápido" className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white shadow-sm p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-800">Atividades recentes</h2>
            <Link to="/auditoria" className="shrink-0 text-sm font-medium text-teal-700 hover:text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500">Consultar auditoria completa</Link>
          </div>
          {data.recentActivities.length ? (
            <ul className="divide-y divide-slate-100">
              {data.recentActivities.map((activity) => (
                <li key={activity.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="mt-0.5 rounded-lg bg-teal-50 p-2 text-teal-700"><Icon name={activityIcons[activity.category]} /></span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-800">{activity.description}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {activity.user?.name ?? 'Sistema'} · {activityDateFormatter.format(new Date(activity.createdAt))}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">Ainda não há atividades administrativas recentes.</p>
          )}
        </article>

        <article className="rounded-xl border border-slate-200 bg-white shadow-sm p-5">
          <div className="mb-4">
            <h2 className="text-lg font-semibold text-slate-800">Acesso rápido</h2>
            <p className="text-sm text-slate-500">Acesse os principais fluxos administrativos.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <QuickLink to="/usuarios" title="Novo usuário" icon="plus" />
            <QuickLink to="/pacientes" title="Novo paciente" icon="heart" />
            <QuickLink to="/agenda" title="Novo agendamento" icon="calendar" />
            <QuickLink to="/psicologos" title="Novo psicólogo" icon="psychologist" />
          </div>
        </article>
      </section>
    </div>
  )
}

function QuickLink({ to, title, icon }: { to: string; title: string; icon: IconName }) {
  return (
    <Link to={to} className="group flex items-center gap-3 rounded-lg border border-slate-200 p-4 transition hover:border-teal-300 hover:bg-teal-50/50 focus:outline-none focus:ring-2 focus:ring-teal-500">
      <span className="rounded-lg bg-teal-50 p-2 text-teal-700 transition group-hover:bg-white"><Icon name={icon} /></span>
      <span className="text-sm font-medium text-slate-700 group-hover:text-teal-800">{title}</span>
    </Link>
  )
}

function DashboardStatCard({ label, value, description, icon, tone }: {
  label: string
  value: number
  description: string
  icon: IconName
  tone: string
}) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white shadow-sm p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-600">{label}</p>
        <span className={`rounded-lg p-2 ${tone}`}><Icon name={icon} /></span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-slate-800">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </article>
  )
}

function DashboardQuickLink({ to, title, description, icon }: {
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

function PsychologistDashboardSkeleton() {
  return (
    <div role="status" aria-label="Carregando painel profissional" className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    </div>
  )
}

function PsychologistDashboard() {
  const toast = useToast()
  const [data, setData] = useState<PsychologistDashboardData | null>(null)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    setLoadError('')
    api<PsychologistDashboardData>('/psychologist-dashboard')
      .then((result) => {
        if (!ignore) setData(result)
      })
      .catch((err) => {
        if (ignore) return
        const message = err instanceof ApiError ? err.message : 'Não foi possível carregar o painel profissional'
        setLoadError(message)
        toast(message, 'error')
      })
    return () => {
      ignore = true
    }
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey])

  async function changeStatus(appointmentId: number, status: 'CONFIRMADO' | 'CANCELADO') {
    if (status === 'CANCELADO' && !window.confirm('Deseja cancelar este atendimento?')) return

    try {
      await api(`/appointments/${appointmentId}/status`, { method: 'POST', body: { status } })
      setReloadKey((key) => key + 1)
      toast(status === 'CONFIRMADO' ? 'Atendimento confirmado' : 'Atendimento cancelado')
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Não foi possível atualizar o atendimento', 'error')
    }
  }

  if (!data && loadError) {
    return (
      <div role="alert" className="rounded-xl border border-red-200 bg-white p-6 text-center">
        <p className="font-medium text-slate-800">Não foi possível carregar o painel profissional</p>
        <p className="mt-1 text-sm text-slate-600">{loadError}</p>
        <Button className="mt-4" onClick={() => setReloadKey((key) => key + 1)}>Tentar novamente</Button>
      </div>
    )
  }

  if (!data) return <PsychologistDashboardSkeleton />

  const dateFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' })
  const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
  const appointmentTimeFormatter = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="space-y-8">
      <section aria-labelledby="psychologist-summary-heading" className="space-y-3">
        <h2 id="psychologist-summary-heading" className="text-lg font-semibold text-slate-800">Resumo da minha rotina</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <DashboardStatCard label="Meus pacientes ativos" value={data.activePatients} description="Pacientes ativos vinculados a você." icon="users" tone="bg-teal-50 text-teal-700" />
          <DashboardStatCard label="Atendimentos hoje" value={data.appointmentsToday} description="Atendimentos previstos para hoje." icon="calendar" tone="bg-blue-50 text-blue-700" />
          <DashboardStatCard label="Aguardando confirmação" value={data.pendingConfirmation} description="Atendimentos que aguardam sua confirmação." icon="clock" tone="bg-amber-50 text-amber-700" />
          <DashboardStatCard label="Próximos 7 dias" value={data.appointmentsNextSevenDays} description="Atendimentos futuros não cancelados." icon="activity" tone="bg-cyan-50 text-cyan-700" />
        </div>
      </section>

      <section aria-label="Agenda e confirmações" className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-xl border border-slate-200 bg-white shadow-sm p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Minha agenda de hoje</h2>
              <p className="text-sm text-slate-500">{new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full' }).format(new Date())}</p>
            </div>
            <Link to="/agenda" className="shrink-0 text-sm font-medium text-teal-700 hover:text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500">Ver minha agenda completa</Link>
          </div>
          {data.todayAppointments.length ? (
            <ul className="divide-y divide-slate-100">
              {data.todayAppointments.map((appointment) => (
                <li key={appointment.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="pt-0.5 text-sm font-semibold tabular-nums text-slate-700">{appointmentTimeFormatter.format(new Date(appointment.startsAt))}</span>
                    <p className="truncate text-sm font-medium text-slate-800">{appointment.patient.name}</p>
                  </div>
                  <Badge tone={appointmentStatusTones[appointment.status]}>{appointmentStatusLabels[appointment.status]}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">Você não possui atendimentos agendados para hoje.</p>
          )}
        </article>

        <article className="rounded-xl border border-slate-200 bg-white shadow-sm p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-800">Aguardando minha confirmação</h2>
              <p className="text-sm text-slate-500">Confirme ou cancele seus atendimentos agendados.</p>
            </div>
            <Link to="/minha-agenda" className="shrink-0 text-sm font-medium text-teal-700 hover:text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500">Ver todos os pendentes</Link>
          </div>
          {data.pendingAppointments.length ? (
            <ul className="divide-y divide-slate-100">
              {data.pendingAppointments.map((appointment) => (
                <li key={appointment.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-800">{appointment.patient.name}</p>
                      <p className="text-xs text-slate-500">
                        {dateFormatter.format(new Date(appointment.startsAt))} · {appointmentTimeFormatter.format(new Date(appointment.startsAt))}–{appointmentTimeFormatter.format(new Date(appointment.endsAt))}
                      </p>
                    </div>
                    <Badge tone={appointmentStatusTones[appointment.status]}>{appointmentStatusLabels[appointment.status]}</Badge>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button onClick={() => void changeStatus(appointment.id, 'CONFIRMADO')}>Confirmar</Button>
                    <Button variant="secondary" onClick={() => void changeStatus(appointment.id, 'CANCELADO')}>Cancelar</Button>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-lg bg-teal-50 px-4 py-8 text-center text-sm text-teal-800">Você não possui atendimentos aguardando confirmação.</p>
          )}
        </article>
      </section>

      <section aria-labelledby="psychologist-upcoming-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="psychologist-upcoming-heading" className="text-lg font-semibold text-slate-800">Próximos atendimentos</h2>
            <p className="text-sm text-slate-500">Seus próximos compromissos, em ordem cronológica.</p>
          </div>
          <Link to="/agenda" className="shrink-0 text-sm font-medium text-teal-700 hover:text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500">Ver todos os próximos atendimentos</Link>
        </div>
        <article className="rounded-xl border border-slate-200 bg-white shadow-sm px-5">
          {data.upcomingAppointments.length ? (
            <ul className="divide-y divide-slate-100">
              {data.upcomingAppointments.map((appointment) => (
                <li key={appointment.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800">{appointment.patient.name}</p>
                    <p className="text-xs text-slate-500">{dateTimeFormatter.format(new Date(appointment.startsAt))} · {appointmentTimeFormatter.format(new Date(appointment.endsAt))}</p>
                  </div>
                  <Badge tone={appointmentStatusTones[appointment.status]}>{appointmentStatusLabels[appointment.status]}</Badge>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-slate-500">Você não possui próximos atendimentos agendados.</p>
          )}
        </article>
      </section>

      <section aria-labelledby="psychologist-quick-access-heading" className="space-y-3">
        <div>
          <h2 id="psychologist-quick-access-heading" className="text-lg font-semibold text-slate-800">Acesso rápido</h2>
          <p className="text-sm text-slate-500">Acesse seus pacientes, agenda e área profissional.</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <DashboardQuickLink to="/pacientes" title="Meus pacientes" description="Consulte seus pacientes vinculados." icon="users" />
          <DashboardQuickLink to="/agenda" title="Minha agenda" description="Consulte seus atendimentos." icon="calendar" />
          <DashboardQuickLink to="/meu-perfil" title="Meu perfil" description="Visualize e atualize seu perfil." icon="user" />
          <DashboardQuickLink to="/minha-agenda" title="Minha área" description="Gerencie seus atendimentos." icon="clipboard" />
        </div>
      </section>
    </div>
  )
}

function PsychologistGreeting({ name }: { name: string }) {
  const [today] = useState(() => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full' }).format(new Date()))

  return (
    <div>
      <p className="text-sm font-medium text-teal-700">Painel profissional</p>
      <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-800">Olá, {name}!</h1>
      <p className="mt-1 text-sm text-slate-600">Acompanhe seus pacientes e organize sua rotina de atendimentos.</p>
      <p className="mt-2 text-sm text-slate-500">{today}</p>
    </div>
  )
}

export default function HomePage() {
  const { user } = useAuth()

  if (user?.role === 'PSICOLOGO') {
    return (
      <div className="space-y-6">
        <PsychologistGreeting name={user.name} />
        <PsychologistDashboard />
      </div>
    )
  }

  if (user?.role === 'ATENDENTE') {
    return <AttendantDashboard name={user.name} />
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-teal-700">Painel administrativo</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-800">Olá, {user?.name}!</h1>
      </div>
      {user?.role === 'ADMIN' && <AdminDashboard />}
    </div>
  )
}
