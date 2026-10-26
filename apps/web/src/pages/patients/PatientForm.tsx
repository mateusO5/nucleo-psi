import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { ApiError, api } from '../../lib/api'
import type { Patient, Psychologist, PsychologistsResponse, Role } from '../../types'

type Props = {
  patient: Patient | null
  role: Role
  onSaved: () => void
  onCancel: () => void
}

const statusOptions = [
  { value: 'ATIVO', label: 'Ativo' },
  { value: 'INATIVO', label: 'Inativo' },
]

export function PatientForm({ patient, role, onSaved, onCancel }: Props) {
  const [name, setName] = useState(patient?.name ?? '')
  const [email, setEmail] = useState(patient?.email ?? '')
  const [phone, setPhone] = useState(patient?.phone ?? '')
  const [birthDate, setBirthDate] = useState(patient?.birthDate?.slice(0, 10) ?? '')
  const [psychologistId, setPsychologistId] = useState(String(patient?.psychologistId ?? ''))
  const [status, setStatus] = useState(patient?.status ?? 'ATIVO')
  const [psychologists, setPsychologists] = useState<Psychologist[]>([])
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const canManageAssignment = role !== 'PSICOLOGO'

  useEffect(() => {
    if (!canManageAssignment) return
    api<PsychologistsResponse>('/psychologists?pageSize=50')
      .then((result) => setPsychologists(result.items))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Não foi possível carregar psicólogos'))
  }, [canManageAssignment])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const body = {
        name,
        email,
        phone,
        birthDate,
        ...(canManageAssignment && { psychologistId: Number(psychologistId) }),
        ...(patient && canManageAssignment && { status }),
      }
      await api(patient ? `/patients/${patient.id}` : '/patients', {
        method: patient ? 'PATCH' : 'POST',
        body,
      })
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar o paciente')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input label="Nome" value={name} onChange={(e) => setName(e.target.value)} required />
      <Input label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Input label="Telefone" value={phone} onChange={(e) => setPhone(e.target.value)} />
      <Input label="Data de nascimento" type="date" value={birthDate} onChange={(e) => setBirthDate(e.target.value)} />
      {canManageAssignment && (
        <>
          <Select
            label="Psicólogo responsável"
            options={[{ value: '', label: 'Selecione' }, ...psychologists.map((p) => ({ value: String(p.id), label: `${p.user.name} — ${p.crp}` }))]}
            value={psychologistId}
            onChange={(e) => setPsychologistId(e.target.value)}
            required
          />
          {patient && <Select label="Situação" options={statusOptions} value={status} onChange={(e) => setStatus(e.target.value as 'ATIVO' | 'INATIVO')} />}
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={submitting}>{submitting ? 'Salvando...' : 'Salvar'}</Button>
      </div>
    </form>
  )
}
