import { useEffect, useState } from 'react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Table, type Column } from '../../components/ui/Table'
import { useAuth } from '../../auth/auth-context'
import { useToast } from '../../components/ui/toast-context'
import { ApiError, api } from '../../lib/api'
import type { Appointment, AppointmentStatus, AppointmentsResponse, Patient, PatientsResponse } from '../../types'
import { AppointmentCard } from './AppointmentCard'

export default function PsychologistPracticePage() {
  const { user } = useAuth()
  const toast = useToast()
  const [patients, setPatients] = useState<Patient[]>([])
  const [appointments, setAppointments] = useState<AppointmentsResponse | null>(null)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    const from = new Date()
    const to = new Date(from)
    to.setDate(to.getDate() + 30)

    Promise.all([
      api<PatientsResponse>('/patients?pageSize=50'),
      api<AppointmentsResponse>(`/appointments?from=${encodeURIComponent(from.toISOString())}&to=${encodeURIComponent(to.toISOString())}&pageSize=100`),
    ])
      .then(([patientData, appointmentData]) => {
        if (ignore) return
        setPatients(patientData.items)
        setAppointments(appointmentData)
        setLoadError('')
      })
      .catch((err) => {
        if (ignore) return
        const message = err instanceof ApiError ? err.message : 'Não foi possível carregar sua área'
        setLoadError(message)
        toast(message, 'error')
      })
    return () => {
      ignore = true
    }
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey])

  async function changeStatus(appointment: Appointment, status: AppointmentStatus) {
    try {
      await api(`/appointments/${appointment.id}/status`, { method: 'POST', body: { status } })
      setReloadKey((key) => key + 1)
      toast(status === 'CANCELADO' ? 'Atendimento cancelado' : 'Status do atendimento atualizado')
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Não foi possível atualizar o atendimento', 'error')
    }
  }

  const patientColumns: Column<Patient>[] = [
    { header: 'Paciente', render: (patient) => patient.name },
    { header: 'E-mail', render: (patient) => patient.email || '—' },
    { header: 'Telefone', render: (patient) => patient.phone || '—' },
    {
      header: 'Situação',
      render: (patient) => (
        <Badge tone={patient.status === 'ATIVO' ? 'green' : 'gray'}>
          {patient.status === 'ATIVO' ? 'Ativo' : 'Inativo'}
        </Badge>
      ),
    },
  ]

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-800">Minha área</h1>
            <p className="text-sm text-slate-500">Seus pacientes ativos, agenda e registros de atendimento.</p>
          </div>
          <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>Atualizar</Button>
        </div>
        <h2 className="text-lg font-semibold text-slate-800">Meus pacientes</h2>
        <Table columns={patientColumns} rows={patients} getKey={(patient) => patient.id} emptyMessage="Você ainda não tem pacientes vinculados." />
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-800">Minha agenda</h2>
          <p className="text-sm text-slate-500">Atendimentos dos próximos 30 dias · {user?.name}</p>
        </div>
        {loadError ? (
          <p role="alert" className="text-red-600">{loadError}</p>
        ) : !appointments ? (
          <p className="text-slate-500">Carregando agenda...</p>
        ) : appointments.items.length ? (
          <div className="space-y-3">
            {appointments.items.map((appointment) => (
              <AppointmentCard
                key={appointment.id}
                appointment={appointment}
                role="PSICOLOGO"
                onStatusChange={changeStatus}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-slate-200 bg-white p-6 text-center text-slate-500">Nenhum atendimento nos próximos 30 dias.</p>
        )}
      </section>
    </div>
  )
}
