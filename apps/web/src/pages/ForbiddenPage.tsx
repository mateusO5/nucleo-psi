import { Link } from 'react-router-dom'
import { Icon } from '../components/ui/Icon'

export default function ForbiddenPage() {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-700">
        <Icon name="shield" className="h-7 w-7" />
      </span>
      <h1 className="mt-4 text-2xl font-bold text-slate-800">Acesso negado</h1>
      <p className="mt-2 text-slate-600">Você não tem permissão para acessar esta página.</p>
      <Link to="/" className="mt-5 inline-block rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700">
        Voltar ao início
      </Link>
    </div>
  )
}
