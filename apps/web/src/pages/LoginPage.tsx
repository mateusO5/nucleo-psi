import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AccessibilityMenu } from '../components/layout/AccessibilityMenu'
import { useAuth } from '../auth/auth-context'
import { Button } from '../components/ui/Button'
import { Icon, type IconName } from '../components/ui/Icon'
import { Input } from '../components/ui/Input'
import { LogoMark } from '../components/ui/Logo'
import { ApiError, isDemoModeEnabled } from '../lib/api'
import { DEMO_PASSWORD } from '../demo/api'

const highlights: { icon: IconName; title: string; text: string }[] = [
  { icon: 'shield', title: 'Acesso por perfil', text: 'Administrador, psicólogo e atendente veem só o que lhes cabe.' },
  { icon: 'calendar', title: 'Agenda com confirmação', text: 'O psicólogo confirma cada atendimento, sem conflito de horários.' },
  { icon: 'clipboard', title: 'Rastreabilidade', text: 'Ações relevantes ficam registradas na auditoria.' },
]

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(email, password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDemoLogin(email: string) {
    setError('')
    setSubmitting(true)
    try {
      await login(email, DEMO_PASSWORD)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível entrar no modo demonstração')
    } finally {
      setSubmitting(false)
    }
  }

  const demoMode = isDemoModeEnabled()

  return (
    <div className="grid min-h-screen bg-canvas lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-linear-to-br from-teal-900 via-teal-900 to-teal-950 p-12 text-teal-100 lg:flex">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal-700/30" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-sand-500/10" />

        <div className="relative flex items-center gap-3">
          <LogoMark className="h-11 w-11" />
          <span className="text-2xl font-bold tracking-tight text-white">NúcleoPsi</span>
        </div>

        <div className="relative max-w-md">
          <h2 className="text-4xl font-bold leading-tight tracking-tight text-white">
            Menos burocracia, mais tempo para o cuidado.
          </h2>
          <p className="mt-4 text-teal-200">
            Cadastros, agenda e auditoria da sua organização de Psicologia em um só lugar, com segurança e privacidade.
          </p>
          <ul className="mt-10 space-y-5">
            {highlights.map((item) => (
              <li key={item.title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sand-300">
                  <Icon name={item.icon} />
                </span>
                <div>
                  <p className="font-semibold text-white">{item.title}</p>
                  <p className="text-sm text-teal-200">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-teal-300">Projeto acadêmico · Dados de demonstração fictícios</p>
      </aside>

      <main className="relative flex items-center justify-center p-4 sm:p-8">
        <div className="absolute right-4 top-4 w-48 sm:right-8 sm:top-8">
          <AccessibilityMenu tone="light" placement="bottom" />
        </div>

        <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-5 rounded-2xl border border-slate-200 bg-white p-8 shadow-lg">
          <div className="space-y-1 text-center">
            <div className="mb-3 flex justify-center lg:hidden">
              <LogoMark className="h-12 w-12" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-800">Bem-vindo de volta</h1>
            <p className="text-sm text-slate-500">Entre com seu e-mail e senha para acessar o NúcleoPsi.</p>
          </div>

          <Input
            label="E-mail"
            type="email"
            autoComplete="email"
            placeholder="voce@exemplo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <Input
            label="Senha"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            endAdornment={
              <button
                type="button"
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                aria-pressed={showPassword}
                onClick={() => setShowPassword((value) => !value)}
                className="rounded-md p-2 text-slate-500 hover:text-slate-800"
              >
                <Icon name={showPassword ? 'eye-off' : 'eye'} className="h-4 w-4" />
              </button>
            }
          />
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full py-2.5" disabled={submitting}>
            {submitting ? 'Entrando...' : 'Entrar'}
          </Button>
          {demoMode && (
            <div className="space-y-2 border-t border-slate-200 pt-4">
              <p className="text-center text-xs font-medium text-slate-500">Acessar demonstração como</p>
              <p className="text-center text-xs leading-relaxed text-slate-500">
                Dados fictícios · alterações locais · senha: <strong>{DEMO_PASSWORD}</strong>
              </p>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleDemoLogin('admin.demo@example.com')}
                  className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-60"
                >
                  Administrador
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleDemoLogin('livia.psicologo@example.com')}
                  className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-60"
                >
                  Psicólogo
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleDemoLogin('atendente.demo@example.com')}
                  className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-semibold text-teal-800 hover:bg-teal-100 disabled:opacity-60"
                >
                  Atendente
                </button>
              </div>
            </div>
          )}
        </form>
      </main>
    </div>
  )
}
