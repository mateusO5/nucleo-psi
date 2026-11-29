import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../components/ui/toast-context'
import { ApiError, api } from '../../lib/api'
import type { Psychologist } from '../../types'
import { PsychologistForm } from './PsychologistForm'

export default function PsychologistProfilePage() {
  const toast = useToast()
  const [psychologist, setPsychologist] = useState<Psychologist | null>(null)
  const [editing, setEditing] = useState(false)
  const [loadError, setLoadError] = useState('')

  async function loadProfile() {
    try {
      const result = await api<{ psychologist: Psychologist }>('/psychologists/me')
      setPsychologist(result.psychologist)
      setLoadError('')
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Erro ao carregar perfil'
      setLoadError(message)
      toast(message, 'error')
    }
  }

  useEffect(() => {
    void loadProfile()
    // toast muda a cada render e não deve disparar nova busca.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!psychologist && loadError) return <p role="alert" className="text-red-600">{loadError}</p>
  if (!psychologist) return <p className="text-slate-500">Carregando perfil...</p>
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight text-slate-800">Meu perfil</h1>
        <Button onClick={() => setEditing(true)}>Editar perfil</Button>
      </div>
      <dl className="grid gap-4 rounded-lg border border-slate-200 bg-white p-6 sm:grid-cols-2">
        <div><dt className="text-sm text-slate-500">Nome</dt><dd>{psychologist.user.name}</dd></div>
        <div><dt className="text-sm text-slate-500">E-mail</dt><dd>{psychologist.user.email}</dd></div>
        <div><dt className="text-sm text-slate-500">CRP</dt><dd>{psychologist.crp}</dd></div>
        <div><dt className="text-sm text-slate-500">Especialidade</dt><dd>{psychologist.specialty || '—'}</dd></div>
        <div><dt className="text-sm text-slate-500">Telefone</dt><dd>{psychologist.phone || '—'}</dd></div>
        <div className="sm:col-span-2"><dt className="text-sm text-slate-500">Biografia</dt><dd>{psychologist.bio || '—'}</dd></div>
      </dl>
      <Modal title="Editar meu perfil" open={editing} onClose={() => setEditing(false)}>
        <PsychologistForm
          psychologist={psychologist}
          endpoint="/psychologists/me"
          onSaved={() => {
            setEditing(false)
            toast('Perfil atualizado')
            void loadProfile()
          }}
          onCancel={() => setEditing(false)}
        />
      </Modal>
    </div>
  )
}
