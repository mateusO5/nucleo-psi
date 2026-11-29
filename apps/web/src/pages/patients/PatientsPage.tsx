import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/auth-context'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { Table, type Column } from '../../components/ui/Table'
import { useToast } from '../../components/ui/toast-context'
import { ApiError, api } from '../../lib/api'
import type { Patient, PatientsResponse } from '../../types'
import { PatientForm } from './PatientForm'

const statusOptions = [
  { value: '', label: 'Todos' },
  { value: 'ATIVO', label: 'Ativo' },
  { value: 'INATIVO', label: 'Inativo' },
]

export default function PatientsPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [filters, setFilters] = useState({ search: '', status: '' })
  const [page, setPage] = useState(1)
  const [data, setData] = useState<PatientsResponse | null>(null)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [editing, setEditing] = useState<Patient | null | undefined>(() =>
    searchParams.get('novo') === '1' ? null : undefined,
  )

  useEffect(() => {
    if (searchParams.get('novo') !== '1') return
    setEditing(null)
    const nextParams = new URLSearchParams(searchParams)
    nextParams.delete('novo')
    setSearchParams(nextParams, { replace: true })
  }, [searchParams, setSearchParams])

  useEffect(() => {
    let ignore = false
    const params = new URLSearchParams({
      page: String(page),
      ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
    })
    api<PatientsResponse>(`/patients?${params}`)
      .then((result) => {
        if (ignore) return
        setData(result)
        setLoadError('')
      })
      .catch((err) => {
        if (ignore) return
        const message = err instanceof ApiError ? err.message : 'Erro ao carregar pacientes'
        setLoadError(message)
        toast(message, 'error')
      })
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, page, reloadKey])

  function searchPatients(event: FormEvent) {
    event.preventDefault()
    setPage(1)
    setFilters({ search, status })
  }

  function saved() {
    setEditing(undefined)
    setReloadKey((value) => value + 1)
    toast('Paciente salvo com sucesso')
  }

  const columns: Column<Patient>[] = [
    { header: 'Nome', render: (patient) => patient.name },
    { header: 'E-mail', render: (patient) => patient.email || '—' },
    { header: 'Telefone', render: (patient) => patient.phone || '—' },
    { header: 'Psicólogo', render: (patient) => patient.psychologist.user.name },
    {
      header: 'Situação',
      render: (patient) => <Badge tone={patient.status === 'ATIVO' ? 'green' : 'gray'}>{patient.status === 'ATIVO' ? 'Ativo' : 'Inativo'}</Badge>,
    },
    {
      header: 'Ações',
      render: (patient) => <Button variant="secondary" onClick={() => setEditing(patient)}>Editar</Button>,
    },
  ]
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-slate-800">Pacientes</h1>
        {user?.role !== 'PSICOLOGO' && <Button onClick={() => setEditing(null)}>Novo paciente</Button>}
      </div>
      <form onSubmit={searchPatients} className="flex flex-wrap items-end gap-3">
        <Input label="Buscar" placeholder="Nome, e-mail ou telefone" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select label="Situação" options={statusOptions} value={status} onChange={(e) => setStatus(e.target.value)} />
        <Button type="submit">Filtrar</Button>
      </form>
      {data ? (
        <Table columns={columns} rows={data.items} getKey={(patient) => patient.id} emptyMessage="Nenhum paciente encontrado" />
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
      <Modal title={editing ? 'Editar paciente' : 'Novo paciente'} open={editing !== undefined} onClose={() => setEditing(undefined)}>
        {editing !== undefined && user && (
          <PatientForm patient={editing} role={user.role} onSaved={saved} onCancel={() => setEditing(undefined)} />
        )}
      </Modal>
    </div>
  )
}
