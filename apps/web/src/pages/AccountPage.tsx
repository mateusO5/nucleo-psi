import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/auth-context'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { useToast } from '../components/ui/toast-context'
import { ApiError, api } from '../lib/api'
import { roleLabels } from '../types'

export default function AccountPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')

    if (newPassword.length < 8) return setError('A nova senha deve ter ao menos 8 caracteres')
    if (newPassword !== confirmation) return setError('A confirmação não confere com a nova senha')
    if (newPassword === currentPassword) return setError('A nova senha deve ser diferente da atual')

    setSubmitting(true)
    try {
      await api('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmation('')
      toast('Senha alterada com sucesso')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível alterar a senha')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm font-medium text-teal-700">Segurança</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-800">Minha conta</h1>
        <p className="mt-1 text-sm text-slate-600">
          {user?.name} · {user?.email} · {user && roleLabels[user.role]}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        aria-label="Alterar senha"
        className="max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-lg font-semibold text-slate-800">Alterar senha</h2>
        <Input
          label="Senha atual"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
        />
        <Input
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
        />
        <p className="-mt-2 text-xs text-slate-500">Use ao menos 8 caracteres. Sua senha é guardada apenas como hash.</p>
        <Input
          label="Confirmar nova senha"
          type="password"
          autoComplete="new-password"
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
          required
        />
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Salvando...' : 'Salvar nova senha'}
        </Button>
      </form>
    </div>
  )
}
