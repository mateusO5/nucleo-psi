import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { AccessibilityContext, type FontSize } from './accessibility-context'

const STORAGE_KEY = 'nucleopsi:accessibility'

type Stored = { fontSize: FontSize; highContrast: boolean }

const defaults: Stored = { fontSize: 'md', highContrast: false }

function load(): Stored {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaults
    const data = JSON.parse(raw) as Partial<Stored>
    return {
      fontSize: data.fontSize === 'lg' || data.fontSize === 'xl' ? data.fontSize : 'md',
      highContrast: data.highContrast === true,
    }
  } catch {
    return defaults
  }
}

// Guarda as preferências no navegador e as aplica no <html> (ver index.css).
export function AccessibilityProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Stored>(load)

  useEffect(() => {
    const root = document.documentElement
    if (prefs.fontSize === 'md') root.removeAttribute('data-font')
    else root.setAttribute('data-font', prefs.fontSize)
    if (prefs.highContrast) root.setAttribute('data-contrast', 'high')
    else root.removeAttribute('data-contrast')

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))
    } catch {
      // Armazenamento indisponível: a preferência vale apenas para esta sessão.
    }
  }, [prefs])

  const value = useMemo(
    () => ({
      fontSize: prefs.fontSize,
      highContrast: prefs.highContrast,
      setFontSize: (fontSize: FontSize) => setPrefs((current) => ({ ...current, fontSize })),
      setHighContrast: (highContrast: boolean) => setPrefs((current) => ({ ...current, highContrast })),
      reset: () => setPrefs(defaults),
    }),
    [prefs],
  )

  return <AccessibilityContext.Provider value={value}>{children}</AccessibilityContext.Provider>
}
