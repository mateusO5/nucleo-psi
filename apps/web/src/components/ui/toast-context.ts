import { createContext, useContext } from 'react'

export type ToastType = 'success' | 'error'

export const ToastContext = createContext<((message: string, type?: ToastType) => void) | null>(null)

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast deve ser usado dentro de ToastProvider')
  return context
}
