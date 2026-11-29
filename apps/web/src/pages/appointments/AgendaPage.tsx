import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/auth-context'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { useToast } from '../../components/ui/toast-context'
import { ApiError, api } from '../../lib/api'
import type {
  Appointment,
  AppointmentStatus,
  AppointmentsResponse,
  Patient,
  PatientsResponse,
  Psychologist,
  PsychologistsResponse,
} from '../../types'
import { AppointmentCard } from './AppointmentCard'
import { AppointmentForm } from './AppointmentForm'

type View = 'day' | 'week'
const statusOptions = [
  { value: '', label: 'Todos os status' },
  { value: 'AGENDADO', label: 'Agendado' },
  { value: 'CONFIRMADO', label: 'Confirmado' },
  { value: 'CANCELADO', label: 'Cancelado' },
  { value: 'REALIZADO', label: 'Realizado' },
  { value: 'FALTOU', label: 'Faltou' },
]

function localDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateRange(dateValue: string, view: View) {
  const [year, month, day] = dateValue.split('-').map(Number)
  const start = new Date(year, month - 1, day)
  if (view === 'week') {
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  }
  const end = new Date(start)
  end.setDate(end.getDate() + (view === 'week' ? 7 : 1))
  return { from: start.toISOString(), to: end.toISOString() }
}

export default function AgendaPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useToast()
  const [date, setDate] = useState(localDate(new Date()))
  const [view, setView] = useState<View>('day')
  const [draft, setDraft] = useState({ psychologistId: '', patientId: '', status: '' })
  const [filters, setFilters] = useState({ psychologistId: '', patientId: '', status: '' })
  const [page, setPage] = useState(1)
  const [data, setData] = useState<AppointmentsResponse | null>(null)
  const [patients, setPatients] = useState<Patient[]>([])
  const [psychologists, setPsychologists] = useState<Psychologist[]>([])
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [editing, setEditing] = useState<Appointment | null | undefined>(() =>
    searchParams.get('novo') === '1' ? null : undefined,
  )
  const canManageSchedule = user?.role !== 'PSICOLOGO'

  useEffect(() => {
    if (searchParams.get('novo') !== '1' || !canManageSchedule) return
    setEditing(null)
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('novo')
    setSearchParams(nextParams, { replace: true })
  }, [canManageSchedule, searchParams, setSearchParams])

  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams({
      ...dateRange(date, view),
      page: String(page),
      ...(filters.psychologistId && { psychologistId: filters.psychologistId }),
      ...(filters.patientId && { patientId: filters.patientId }),
      ...(filters.status && { status: filters.status }),
    })
    api<AppointmentsResponse>(`/appointments?${params}`)
      .then((result) => {
        if (ignore) return
        setData(result)
        setLoadError('')
      })
      .catch((err) => {
        if (ignore) return
        const message = err instanceof ApiError ? err.message : 'Não foi possível carregar a agenda'
        setLoadError(message)
        toast(message, 'error')
      })
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date, view, filters, page, reloadKey])

  useEffect(() => {
    let ignore = false
    api<PatientsResponse>('/patients?pageSize=50')
      .then((result) => !ignore && setPatients(result.items))
      .catch((err) => !ignore && toast(err instanceof ApiError ? err.message : 'Erro ao carregar pacientes', 'error'))
    if (canManageSchedule) {
      api<PsychologistsResponse>('/psychologists?pageSize=50')
        .then((result) => !ignore && setPsychologists(result.items))
        .catch((err) => !ignore && toast(err instanceof ApiError ? err.message : 'Erro ao carregar psicólogos', 'error'))
    }
    return () => {
      ignore = true
    }
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManageSchedule])

  function applyFilters(event: FormEvent) {
    event.preventDefault()
    setPage(1)
    setFilters(draft)
  }

  async function changeStatus(appointment: Appointment, status: AppointmentStatus) {
    try {
      await api(`/appointments/${appointment.id}/status`, { method: 'POST', body: { status } })
      setReloadKey((key) => key + 1)
      toast(status === 'CANCELADO' ? 'Atendimento cancelado' : 'Status do atendimento atualizado')
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Não foi possível atualizar o atendimento', 'error')
    }
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1
  const dateLabel = view === 'day'
    ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'full' }).format(new Date(`${date}T12:00:00`))
    : (() => {
        const range = dateRange(date, view)
        const end = new Date(range.to)
        end.setMilliseconds(-1)
        return `${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(new Date(range.from))} – ${new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(end)}`
      })()

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-slate-800">Agenda</h1>
        {canManageSchedule && <Button onClick={() => setEditing(null)}>Novo agendamento</Button>}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Input label="Data" type="date" value={date} onChange={(event) => { setPage(1); setDate(event.target.value) }} />
        <Button variant={view === 'day' ? 'primary' : 'secondary'} onClick={() => { setPage(1); setView('day') }}>Dia</Button>
        <Button variant={view === 'week' ? 'primary' : 'secondary'} onClick={() => { setPage(1); setView('week') }}>Semana</Button>
        <p className="pb-2 text-sm text-slate-600">{dateLabel}</p>
      </div>
      {canManageSchedule && (
        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-3">
          <Select
            label="Psicólogo"
            options={[{ value: '', label: 'Todos' }, ...psychologists.map((p) => ({ value: String(p.id), label: p.user.name }))]}
            value={draft.psychologistId}
            onChange={(event) => setDraft({ ...draft, psychologistId: event.target.value })}
          />
          <Select
            label="Paciente"
            options={[{ value: '', label: 'Todos' }, ...patients.map((patient) => ({ value: String(patient.id), label: patient.name }))]}
            value={draft.patientId}
            onChange={(event) => setDraft({ ...draft, patientId: event.target.value })}
          />
          <Select label="Status" options={statusOptions} value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })} />
          <Button type="submit">Filtrar</Button>
        </form>
      )}
      {data ? (
        data.items.length ? (
          <div className="space-y-3">
            {data.items.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                role={user!.role}
                onStatusChange={changeStatus}
                onEdit={setEditing}
              />
            ))}
          </div>
        ) : <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-slate-500">Nenhum atendimento neste período.</p>
      ) : loadError ? (
        <p role="alert" className="text-red-600">{loadError}</p>
      ) : (
        <p className="text-slate-500">Carregando agenda...</p>
      )}
      <div className="flex items-center justify-end gap-3 text-sm text-slate-600">
        <span>Página {page} de {totalPages}</span>
        <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
        <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Próxima</Button>
      </div>
      <Modal title={editing ? 'Editar agendamento' : 'Novo agendamento'} open={editing !== undefined} onClose={() => setEditing(undefined)}>
        {editing !== undefined && (
          <AppointmentForm
            appointment={editing}
            onSaved={() => {
              setEditing(undefined)
              setReloadKey((key) => key + 1)
              toast('Agendamento salvo com sucesso')
            }}
            onCancel={() => setEditing(undefined)}
          />
        )}
      </Modal>
    </div>
  )
}
