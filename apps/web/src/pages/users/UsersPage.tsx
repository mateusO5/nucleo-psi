import { useEffect, useState, type FormEvent } from 'react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { Table, type Column } from '../../components/ui/Table'
import { useToast } from '../../components/ui/toast-context'
import { ApiError, api } from '../../lib/api'
import {
  roleLabels,
  statusLabels,
  type ManagedUser,
  type UserStatus,
  type UsersResponse,
} from '../../types'
import { UserForm } from './UserForm'

const statusTones: Record<UserStatus, 'green' | 'gray' | 'red'> = {
  ATIVO: 'green',
  INATIVO: 'gray',
  BLOQUEADO: 'red',
}

const withAll = (labels: Record<string, string>) => [
  { value: '', label: 'Todos' },
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
]

const emptyFilters = { search: '', role: '', status: '' }

export default function UsersPage() {
  const toast = useToast()
  const [draft, setDraft] = useState(emptyFilters)
  const [filters, setFilters] = useState(emptyFilters)
  const [page, setPage] = useState(1)
  const [data, setData] = useState<UsersResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [reloadKey, setReloadKey] = useState(0)
  // undefined = formulário fechado; null = novo usuário; objeto = edição.
  const [editing, setEditing] = useState<ManagedUser | null | undefined>(undefined)

  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams({ page: String(page), ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) })

    setLoading(true)
    api<UsersResponse>(`/users?${params}`)
      .then((result) => !ignore && setData(result))
      .catch((err) => !ignore && toast(err instanceof ApiError ? err.message : 'Erro ao carregar usuários', 'error'))
      .finally(() => !ignore && setLoading(false))

    return () => {
      ignore = true
    }
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, page, reloadKey])

  function handleSearch(event: FormEvent) {
    event.preventDefault()
    setPage(1)
    setFilters(draft)
  }

  function handleSaved() {
    toast('Usuário salvo com sucesso')
    setEditing(undefined)
    setReloadKey((key) => key + 1)
  }

  const columns: Column<ManagedUser>[] = [
    { header: 'Nome', render: (u) => u.name },
    { header: 'E-mail', render: (u) => u.email },
    { header: 'Perfil', render: (u) => roleLabels[u.role] },
    { header: 'Situação', render: (u) => <Badge tone={statusTones[u.status]}>{statusLabels[u.status]}</Badge> },
    {
      header: 'Ações',
      render: (u) => (
        <Button variant="secondary" onClick={() => setEditing(u)}>
          Editar
        </Button>
      ),
    },
  ]

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-slate-800">Usuários</h1>
        <Button onClick={() => setEditing(null)}>Novo usuário</Button>
      </div>

      <form onSubmit={handleSearch} className="flex flex-wrap items-end gap-3">
        <Input
          label="Buscar"
          placeholder="Nome ou e-mail"
          value={draft.search}
          onChange={(e) => setDraft({ ...draft, search: e.target.value })}
        />
        <Select
          label="Perfil"
          options={withAll(roleLabels)}
          value={draft.role}
          onChange={(e) => setDraft({ ...draft, role: e.target.value })}
        />
        <Select
          label="Situação"
          options={withAll(statusLabels)}
          value={draft.status}
          onChange={(e) => setDraft({ ...draft, status: e.target.value })}
        />
        <Button type="submit">Filtrar</Button>
      </form>

      {loading && !data ? (
        <p className="text-slate-500">Carregando...</p>
      ) : (
        <Table columns={columns} rows={data?.items ?? []} getKey={(u) => u.id} emptyMessage="Nenhum usuário encontrado" />
      )}

      <div className="flex items-center justify-end gap-3 text-sm text-slate-600">
        <span>
          Página {page} de {totalPages}
        </span>
        <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
          Anterior
        </Button>
        <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
          Próxima
        </Button>
      </div>

      <Modal title={editing ? 'Editar usuário' : 'Novo usuário'} open={editing !== undefined} onClose={() => setEditing(undefined)}>
        {editing !== undefined && (
          <UserForm user={editing} onSaved={handleSaved} onCancel={() => setEditing(undefined)} />
        )}
      </Modal>
    </div>
  )
}
