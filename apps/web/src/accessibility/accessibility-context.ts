import { createContext, useContext } from 'react'

export type FontSize = 'md' | 'lg' | 'xl'

export type AccessibilityContextValue = {
  fontSize: FontSize
  highContrast: boolean
  setFontSize: (size: FontSize) => void
  setHighContrast: (enabled: boolean) => void
  reset: () => void
}

// Valor padrão inofensivo: componentes isolados (e testes) funcionam sem o provider.
export const AccessibilityContext = createContext<AccessibilityContextValue>({
  fontSize: 'md',
  highContrast: false,
  setFontSize: () => {},
  setHighContrast: () => {},
  reset: () => {},
})

export function useAccessibility() {
  return useContext(AccessibilityContext)
}
