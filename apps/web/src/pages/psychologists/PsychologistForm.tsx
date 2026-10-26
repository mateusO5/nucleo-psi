import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { ApiError, api } from '../../lib/api'
import type { Psychologist } from '../../types'

type Props = {
  psychologist: Psychologist | null
  endpoint?: string
  onSaved: () => void
  onCancel: () => void
}

export function PsychologistForm({ psychologist, endpoint, onSaved, onCancel }: Props) {
  const [name, setName] = useState(psychologist?.user.name ?? '')
  const [email, setEmail] = useState(psychologist?.user.email ?? '')
  const [password, setPassword] = useState('')
  const [crp, setCrp] = useState(psychologist?.crp ?? '')
  const [specialty, setSpecialty] = useState(psychologist?.specialty ?? '')
  const [phone, setPhone] = useState(psychologist?.phone ?? '')
  const [bio, setBio] = useState(psychologist?.bio ?? '')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      const body = {
        name,
        email,
        crp,
        specialty: specialty || null,
        phone: phone || null,
        bio: bio || null,
        ...(!psychologist && { password }),
      }
      const path = endpoint ?? (psychologist ? `/psychologists/${psychologist.id}` : '/psychologists')
      await api(path, { method: psychologist || endpoint ? 'PATCH' : 'POST', body })
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar o perfil')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input label="Nome" value={name} onChange={(e) => setName(e.target.value)} required />
      <Input label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      {!psychologist && !endpoint && (
        <Input label="Senha inicial" type="password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
      )}
      <Input label="CRP" value={crp} onChange={(e) => setCrp(e.target.value)} required />
      <Input label="Especialidade" value={specialty} onChange={(e) => setSpecialty(e.target.value)} />
      <Input label="Telefone" value={phone} onChange={(e) => setPhone(e.target.value)} />
      <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
        Biografia
        <textarea
          className="rounded-md border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          rows={3}
          value={bio}
          onChange={(e) => setBio(e.target.value)}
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
