const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3333/api'

export class ApiError extends Error {
  status: number
  code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

// Cliente HTTP simples: envia o cookie de sessão e converte erros { code, message } em ApiError.
export async function api<T = void>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    credentials: 'include',
    headers: options.body ? { 'Content-Type': 'application/json' } : undefined,
    body: options.body ? JSON.stringify(options.body) : undefined,
  })

  if (!res.ok) {
    const data = await res.json().catch(() => null)
    throw new ApiError(res.status, data?.code ?? 'UNKNOWN', data?.message ?? 'Erro inesperado')
  }

  return res.status === 204 ? (undefined as T) : res.json()
}
