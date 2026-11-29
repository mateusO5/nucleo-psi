import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/auth-context'
import { ApiError, api } from '../../lib/api'
import type { RemindersResponse } from '../../types'
import { Button } from '../ui/Button'
import { Icon } from '../ui/Icon'
import { useToast } from '../ui/toast-context'

// Avisa o layout (contador da Agenda) que os lembretes mudaram.
export const REMINDERS_CHANGED_EVENT = 'reminders:changed'

const MAX_VISIBLE = 5
const timeFormatter = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

function dayLabel(iso: string) {
  return new Date(iso).toDateString() === new Date().toDateString() ? 'Hoje' : 'Amanhã'
}

export function RemindersBanner() {
  const { user } = useAuth()
  const toast = useToast()
  const [data, setData] = useState<RemindersResponse | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [confirmingId, setConfirmingId] = useState<number | null>(null)

  useEffect(() => {
    let ignore = false
    // Lembretes não são críticos: se a consulta falhar, o aviso simplesmente não aparece.
    api<RemindersResponse>('/reminders')
      .then((result) => {
        if (!ignore) setData(result)
      })
      .catch(() => {
        if (!ignore) setData(null)
      })
    return () => {
      ignore = true
    }
  }, [reloadKey])

  async function confirm(id: number) {
    setConfirmingId(id)
    try {
      await api(`/appointments/${id}/status`, { method: 'POST', body: { status: 'CONFIRMADO' } })
      toast('Atendimento confirmado')
      setReloadKey((key) => key + 1)
      window.dispatchEvent(new Event(REMINDERS_CHANGED_EVENT))
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Não foi possível confirmar o atendimento', 'error')
    } finally {
      setConfirmingId(null)
    }
  }

  if (!data || !Array.isArray(data.items) || data.total === 0) return null

  const isPsychologist = user?.role === 'PSICOLOGO'
  const visible = data.items.slice(0, MAX_VISIBLE)
  const hidden = data.total - visible.length

  return (
    <section
      aria-labelledby="reminders-heading"
      className="rounded-xl border border-amber-300 bg-amber-50 p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="rounded-lg bg-amber-100 p-2 text-amber-700">
            <Icon name="bell" />
          </span>
          <div>
            <h2 id="reminders-heading" className="text-base font-bold text-amber-900">
              {data.total === 1
                ? '1 atendimento aguardando confirmação'
                : `${data.total} atendimentos aguardando confirmação`}
            </h2>
            <p className="text-sm text-amber-800">
              {data.today} hoje · {data.tomorrow} amanhã
            </p>
          </div>
        </div>
        <Link
          to="/agenda"
          className="text-sm font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-950"
        >
          Abrir agenda
        </Link>
      </div>

      <ul className="mt-3 divide-y divide-amber-200">
        {visible.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="rounded-full bg-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-900">
                {dayLabel(item.startsAt)}
              </span>
              <span className="text-sm font-semibold tabular-nums text-slate-800">
                {timeFormatter.format(new Date(item.startsAt))}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-800">{item.patient.name}</p>
                {!isPsychologist && <p className="truncate text-xs text-slate-600">{item.psychologist.user.name}</p>}
              </div>
            </div>
            {isPsychologist && (
              <Button
                variant="secondary"
                className="px-3 py-1.5"
                disabled={confirmingId === item.id}
                aria-label={`Confirmar atendimento de ${item.patient.name}`}
                onClick={() => confirm(item.id)}
              >
                Confirmar
              </Button>
            )}
          </li>
        ))}
      </ul>
      {hidden > 0 && <p className="mt-2 text-xs text-amber-800">e mais {hidden} na agenda.</p>}
    </section>
  )
}
