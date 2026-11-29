import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { Table, type Column } from '../../components/ui/Table'
import { useToast } from '../../components/ui/toast-context'
import { ApiError, api } from '../../lib/api'
import type { AuditEntry, AuditResponse, ManagedUser, UsersResponse } from '../../types'

const entityOptions = [
  { value: '', label: 'Todas' },
  { value: 'User', label: 'Usuário' },
  { value: 'Psychologist', label: 'Psicólogo' },
  { value: 'Patient', label: 'Paciente' },
  { value: 'Appointment', label: 'Atendimento' },
]

const timestamp = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
const actionLabel = (action: string) => action.replaceAll('_', ' ').toLocaleLowerCase('pt-BR')
const entityLabel: Record<string, string> = {
  User: 'Usuário',
  Psychologist: 'Psicólogo',
  Patient: 'Paciente',
  Appointment: 'Atendimento',
}

export default function AuditPage() {
  const toast = useToast()
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [draft, setDraft] = useState({ userId: '', action: '', entity: '', from: '', to: '' })
  const [filters, setFilters] = useState(draft)
  const [page, setPage] = useState(1)
  const [data, setData] = useState<AuditResponse | null>(null)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    let ignore = false
    api<UsersResponse>('/users?pageSize=50')
      .then((result) => !ignore && setUsers(result.items))
      .catch((err) => !ignore && toast(err instanceof ApiError ? err.message : 'Não foi possível carregar usuários', 'error'))
    return () => {
      ignore = true
    }
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams({
      page: String(page),
      ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
    })
    api<AuditResponse>(`/audit-logs?${params}`)
      .then((result) => {
        if (ignore) return
        setData(result)
        setLoadError('')
      })
      .catch((err) => {
        if (ignore) return
        const message = err instanceof ApiError ? err.message : 'Não foi possível carregar a auditoria'
        setLoadError(message)
        toast(message, 'error')
      })
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, page, reloadKey])

  function applyFilters(event: FormEvent) {
    event.preventDefault()
    setPage(1)
    setFilters(draft)
  }

  const columns: Column<AuditEntry>[] = [
    { header: 'Data e hora', render: (entry) => timestamp.format(new Date(entry.createdAt)) },
    { header: 'Usuário', render: (entry) => entry.user?.name ?? 'Sistema' },
    { header: 'Ação', render: (entry) => actionLabel(entry.action) },
    { header: 'Entidade', render: (entry) => `${entityLabel[entry.entity] ?? entry.entity}${entry.entityId ? ` #${entry.entityId}` : ''}` },
  ]
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight text-slate-800">Auditoria</h1>
      <form onSubmit={applyFilters} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Select
          label="Usuário"
          options={[{ value: '', label: 'Todos' }, ...users.map((user) => ({ value: String(user.id), label: user.name }))]}
          value={draft.userId}
          onChange={(event) => setDraft({ ...draft, userId: event.target.value })}
        />
        <Input label="Ação" placeholder="Ex.: LOGIN" value={draft.action} onChange={(event) => setDraft({ ...draft, action: event.target.value.trim().toUpperCase() })} />
        <Select label="Entidade" options={entityOptions} value={draft.entity} onChange={(event) => setDraft({ ...draft, entity: event.target.value })} />
        <Input label="De" type="date" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
        <Input label="Até" type="date" value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
        <div className="flex items-end">
          <Button type="submit">Filtrar</Button>
        </div>
      </form>
      {data ? (
        <Table columns={columns} rows={data.items} getKey={(entry) => entry.id} emptyMessage="Nenhum registro de auditoria encontrado" />
      ) : loadError ? (
        <p role="alert" className="text-red-600">{loadError}</p>
      ) : (
        <p className="text-slate-500">Carregando registros...</p>
      )}
      <div className="flex items-center justify-end gap-3 text-sm text-slate-600">
        <span>Página {page} de {totalPages}</span>
        <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
        <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Próxima</Button>
        <Button variant="secondary" onClick={() => setReloadKey((key) => key + 1)}>Atualizar</Button>
      </div>
    </div>
  )
}
