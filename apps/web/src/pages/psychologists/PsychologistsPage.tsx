import { useEffect, useState, type FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { Table, type Column } from '../../components/ui/Table'
import { useAuth } from '../../auth/auth-context'
import { useToast } from '../../components/ui/toast-context'
import { ApiError, api } from '../../lib/api'
import type { Psychologist, PsychologistsResponse } from '../../types'
import { PsychologistForm } from './PsychologistForm'

export default function PsychologistsPage() {
  const { user } = useAuth()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<PsychologistsResponse | null>(null)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [editing, setEditing] = useState<Psychologist | null | undefined>(undefined)
  const [viewing, setViewing] = useState<Psychologist | null>(null)

  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams({ page: String(page), ...(query && { search: query }) })
    api<PsychologistsResponse>(`/psychologists?${params}`)
      .then((result) => {
        if (ignore) return
        setData(result)
        setLoadError('')
      })
      .catch((err) => {
        if (ignore) return
        const message = err instanceof ApiError ? err.message : 'Erro ao carregar psicólogos'
        setLoadError(message)
        toast(message, 'error')
      })
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, page, reloadKey])

  function submitSearch(event: FormEvent) {
    event.preventDefault()
    setPage(1)
    setQuery(search)
  }

  function saved() {
    setEditing(undefined)
    setReloadKey((value) => value + 1)
    toast('Perfil salvo com sucesso')
  }

  const columns: Column<Psychologist>[] = [
    { header: 'Nome', render: (p) => p.user.name },
    { header: 'E-mail', render: (p) => p.user.email },
    { header: 'CRP', render: (p) => p.crp },
    { header: 'Especialidade', render: (p) => p.specialty || '—' },
    {
      header: 'Ações',
      render: (p) => (
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setViewing(p)}>Detalhes</Button>
          {user?.role === 'ADMIN' && <Button variant="secondary" onClick={() => setEditing(p)}>Editar</Button>}
        </div>
      ),
    },
  ]
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-slate-800">Psicólogos</h1>
        {user?.role === 'ADMIN' && <Button onClick={() => setEditing(null)}>Novo psicólogo</Button>}
      </div>
      <form onSubmit={submitSearch} className="flex items-end gap-3">
        <Input label="Buscar" placeholder="Nome, e-mail, CRP ou especialidade" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Button type="submit">Buscar</Button>
      </form>
      {data ? (
        <Table columns={columns} rows={data.items} getKey={(p) => p.id} emptyMessage="Nenhum psicólogo encontrado" />
      ) : loadError ? (
        <p role="alert" className="text-red-600">{loadError}</p>
      ) : (
        <p className="text-slate-500">Carregando...</p>
      )}
      <div className="flex items-center justify-end gap-3 text-sm text-slate-600">
        <span>Página {page} de {totalPages}</span>
        <Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
        <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Próxima</Button>
      </div>
      <Modal title={editing ? 'Editar psicólogo' : 'Novo psicólogo'} open={editing !== undefined} onClose={() => setEditing(undefined)}>
        {editing !== undefined && <PsychologistForm psychologist={editing} onSaved={saved} onCancel={() => setEditing(undefined)} />}
      </Modal>
      <Modal title="Detalhes do psicólogo" open={viewing !== null} onClose={() => setViewing(null)}>
        {viewing && (
          <dl className="grid gap-3 text-sm">
            <div><dt className="font-medium text-slate-500">Nome</dt><dd>{viewing.user.name}</dd></div>
            <div><dt className="font-medium text-slate-500">E-mail</dt><dd>{viewing.user.email}</dd></div>
            <div><dt className="font-medium text-slate-500">CRP</dt><dd>{viewing.crp}</dd></div>
            <div><dt className="font-medium text-slate-500">Especialidade</dt><dd>{viewing.specialty || '—'}</dd></div>
            <div><dt className="font-medium text-slate-500">Telefone</dt><dd>{viewing.phone || '—'}</dd></div>
            <div><dt className="font-medium text-slate-500">Biografia</dt><dd>{viewing.bio || '—'}</dd></div>
          </dl>
        )}
      </Modal>
    </div>
  )
}
