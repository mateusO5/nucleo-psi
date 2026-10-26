import { useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { ApiError, api } from '../../lib/api'
import { roleLabels, statusLabels, type ManagedUser, type Role, type UserStatus } from '../../types'

type Props = {
  user: ManagedUser | null // null = novo usuário
  onSaved: () => void
  onCancel: () => void
}

const roleOptions = Object.entries(roleLabels).map(([value, label]) => ({ value, label }))
const statusOptions = Object.entries(statusLabels).map(([value, label]) => ({ value, label }))

export function UserForm({ user, onSaved, onCancel }: Props) {
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [password, setPassword] = useState('')
  const [role, setRole] = useState<Role>(user?.role ?? 'ATENDENTE')
  const [status, setStatus] = useState<UserStatus>(user?.status ?? 'ATIVO')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      if (user) {
        // Na edição, só envia a senha se foi preenchida.
        await api(`/users/${user.id}`, {
          method: 'PATCH',
          body: { name, email, role, status, ...(password && { password }) },
        })
      } else {
        await api('/users', { method: 'POST', body: { name, email, password, role } })
      }
      onSaved()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Input label="Nome" value={name} onChange={(e) => setName(e.target.value)} required />
      <Input label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <Input
        label={user ? 'Nova senha (deixe em branco para manter)' : 'Senha'}
        type="password"
        minLength={8}
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required={!user}
      />
      <Select
        label="Perfil"
        options={roleOptions.filter((option) => option.value !== 'PSICOLOGO' || user?.role === 'PSICOLOGO')}
        value={role}
        onChange={(e) => setRole(e.target.value as Role)}
      />
      {user && (
        <Select
          label="Situação"
          options={statusOptions}
          value={status}
          onChange={(e) => setStatus(e.target.value as UserStatus)}
        />
      )}
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Salvando...' : 'Salvar'}
        </Button>
      </div>
    </form>
  )
}
