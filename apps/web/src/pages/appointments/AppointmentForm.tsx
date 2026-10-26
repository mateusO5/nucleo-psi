import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { ApiError, api } from '../../lib/api'
import type { Appointment, PatientsResponse } from '../../types'

type Props = {
  appointment: Appointment | null
  onSaved: () => void
  onCancel: () => void
}

function localDateTime(value: string) {
  const date = new Date(value)
  const offset = date.getTimezoneOffset()
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 16)
}

export function AppointmentForm({ appointment, onSaved, onCancel }: Props) {
  const [patients, setPatients] = useState<PatientsResponse['items']>([])
  const [patientSearch, setPatientSearch] = useState('')
  const [patientId, setPatientId] = useState(String(appointment?.patientId ?? ''))
  const [startsAt, setStartsAt] = useState(appointment ? localDateTime(appointment.startsAt) : '')
  const [endsAt, setEndsAt] = useState(appointment ? localDateTime(appointment.endsAt) : '')
  const [notes, setNotes] = useState(appointment?.notes ?? '')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams({ status: 'ATIVO', pageSize: '50', ...(patientSearch && { search: patientSearch }) })
    api<PatientsResponse>(`/patients?${params}`)
      .then((result) => !ignore && setPatients(result.items))
      .catch((err) => !ignore && setError(err instanceof ApiError ? err.message : 'Não foi possível carregar os pacientes'))
    return () => {
      ignore = true
    }
  }, [patientSearch])

  const selectedPatient = patients.find((patient) => patient.id === Number(patientId))
  const currentPatientOption = appointment && !patients.some((patient) => patient.id === appointment.patientId)
    ? [{ value: String(appointment.patientId), label: `${appointment.patient.name} (vínculo atual)` }]
    : []

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      if (startsAt >= endsAt) {
        setError('O término deve ser posterior ao início')
        return
      }
      const assignedPatient = selectedPatient ?? appointment?.patient
      if (!assignedPatient) {
        setError('Selecione um paciente')
        return
      }
      await api(appointment ? `/appointments/${appointment.id}` : '/appointments', {
        method: appointment ? 'PATCH' : 'POST',
        body: {
          patientId: Number(patientId),
          psychologistId: assignedPatient.psychologistId,
          startsAt: new Date(startsAt).toISOString(),
          endsAt: new Date(endsAt).toISOString(),
          notes: notes || null,
        },
      })
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar o agendamento')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input
        label="Buscar paciente"
        placeholder="Digite o nome, e-mail ou telefone"
        value={patientSearch}
        onChange={(event) => setPatientSearch(event.target.value)}
      />
      <Select
        label="Paciente"
        options={[
          { value: '', label: 'Selecione um paciente ativo' },
          ...currentPatientOption,
          ...patients.map((patient) => ({ value: String(patient.id), label: patient.name })),
        ]}
        value={patientId}
        onChange={(event) => setPatientId(event.target.value)}
        required
      />
      {selectedPatient && (
        <p className="text-sm text-slate-500">Psicólogo responsável: {selectedPatient.psychologist.user.name}</p>
      )}
      <Input label="Início" type="datetime-local" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} required />
      <Input label="Término" type="datetime-local" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} required />
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Observações
        <textarea
          className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          rows={3}
          maxLength={5000}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={submitting}>{submitting ? 'Salvando...' : 'Salvar'}</Button>
      </div>
    </form>
  )
}
