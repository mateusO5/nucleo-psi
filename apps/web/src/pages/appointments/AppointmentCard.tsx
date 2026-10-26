import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { appointmentStatusLabels, type Appointment, type AppointmentStatus, type Role } from '../../types'

type Props = {
  appointment: Appointment
  role: Role
  onStatusChange: (appointment: Appointment, status: AppointmentStatus) => void
  onEdit?: (appointment: Appointment) => void
}

const statusTones: Record<AppointmentStatus, 'blue' | 'green' | 'gray' | 'red' | 'yellow'> = {
  AGENDADO: 'blue',
  CONFIRMADO: 'green',
  CANCELADO: 'gray',
  REALIZADO: 'blue',
  FALTOU: 'yellow',
}

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function AppointmentCard({ appointment, role, onStatusChange, onEdit }: Props) {
  const isPsychologist = role === 'PSICOLOGO'
  const canEdit = !isPsychologist && appointment.status === 'AGENDADO'
  const canStaffCancel = !isPsychologist && ['AGENDADO', 'CONFIRMADO'].includes(appointment.status)

  return (
    <article className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold text-slate-800">{appointment.patient.name}</h3>
          <p className="text-sm text-slate-600">
            {dateTime.format(new Date(appointment.startsAt))} – {new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' }).format(new Date(appointment.endsAt))}
          </p>
          <p className="text-sm text-slate-500">Psicólogo: {appointment.psychologist.user.name}</p>
        </div>
        <Badge tone={statusTones[appointment.status]}>{appointmentStatusLabels[appointment.status]}</Badge>
      </div>
      {appointment.notes && <p className="whitespace-pre-wrap text-sm text-slate-600">{appointment.notes}</p>}
      <div className="flex flex-wrap gap-2">
        {canEdit && onEdit && <Button variant="secondary" onClick={() => onEdit(appointment)}>Editar</Button>}
        {canStaffCancel && <Button variant="secondary" onClick={() => onStatusChange(appointment, 'CANCELADO')}>Cancelar</Button>}
        {isPsychologist && appointment.status === 'AGENDADO' && (
          <>
            <Button onClick={() => onStatusChange(appointment, 'CONFIRMADO')}>Confirmar</Button>
            <Button variant="secondary" onClick={() => onStatusChange(appointment, 'CANCELADO')}>Cancelar</Button>
          </>
        )}
        {isPsychologist && appointment.status === 'CONFIRMADO' && (
          <>
            <Button onClick={() => onStatusChange(appointment, 'REALIZADO')}>Registrar realizado</Button>
            <Button variant="secondary" onClick={() => onStatusChange(appointment, 'FALTOU')}>Registrar falta</Button>
            <Button variant="secondary" onClick={() => onStatusChange(appointment, 'CANCELADO')}>Cancelar</Button>
          </>
        )}
      </div>
    </article>
  )
}
