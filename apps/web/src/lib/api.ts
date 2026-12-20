import { demoApi } from '../demo/api'
import { ApiError } from './errors'

export { ApiError }

function apiUrl() {
  return import.meta.env.VITE_API_URL ?? 'http://localhost:3333/api'
}

export function isDemoModeEnabled(value = import.meta.env.VITE_DEMO_MODE) {
  return value?.trim().toLowerCase() === 'true'
}

// Cliente HTTP simples: envia o cookie de sessão e converte erros { code, message } em ApiError.
export async function api<T = void>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  if (isDemoModeEnabled()) {
    return demoApi<T>(path, options)
  }

  const res = await fetch(`${apiUrl()}${path}`, {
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
