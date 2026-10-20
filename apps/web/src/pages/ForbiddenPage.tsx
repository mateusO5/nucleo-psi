import { Link } from 'react-router-dom'

export default function ForbiddenPage() {
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-semibold text-slate-800">Acesso negado</h1>
      <p className="text-slate-600">Você não tem permissão para acessar esta página.</p>
      <Link to="/" className="text-teal-700 underline">
        Voltar ao início
      </Link>
    </div>
  )
}
