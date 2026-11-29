import { useEffect, useId, useRef, useState } from 'react'
import { useAccessibility, type FontSize } from '../../accessibility/accessibility-context'
import { Icon } from '../ui/Icon'

const sizes: { value: FontSize; label: string; sample: string }[] = [
  { value: 'md', label: 'Normal', sample: 'text-sm' },
  { value: 'lg', label: 'Grande', sample: 'text-base' },
  { value: 'xl', label: 'Muito grande', sample: 'text-xl' },
]

type Props = {
  // "dark" para o menu lateral escuro; "light" para fundos claros (ex.: tela de login).
  tone?: 'dark' | 'light'
  placement?: 'top' | 'bottom'
}

export function AccessibilityMenu({ tone = 'dark', placement = 'top' }: Props) {
  const { fontSize, highContrast, setFontSize, setHighContrast, reset } = useAccessibility()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }
    function onClick(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])

  const triggerStyle =
    tone === 'dark'
      ? 'text-teal-100 hover:bg-white/10 hover:text-white'
      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${triggerStyle}`}
      >
        <Icon name="accessibility" />
        Acessibilidade
      </button>

      {open && (
        <div
          id={panelId}
          role="group"
          aria-label="Opções de acessibilidade"
          className={`absolute left-0 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-4 text-slate-800 shadow-xl ${
            placement === 'top' ? 'bottom-full mb-2' : 'top-full mt-2'
          }`}
        >
          <p className="text-sm font-semibold">Tamanho do texto</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {sizes.map((size) => (
              <button
                key={size.value}
                type="button"
                aria-pressed={fontSize === size.value}
                onClick={() => setFontSize(size.value)}
                className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2 transition ${
                  fontSize === size.value
                    ? 'border-teal-600 bg-teal-50 text-teal-800'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <span className={`font-semibold leading-none ${size.sample}`} aria-hidden="true">
                  Aa
                </span>
                <span className="text-[11px] leading-tight">{size.label}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold" id={`${panelId}-contrast`}>
                Alto contraste
              </p>
              <p className="text-xs text-slate-500">Cores mais fortes e foco reforçado.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={highContrast}
              aria-labelledby={`${panelId}-contrast`}
              onClick={() => setHighContrast(!highContrast)}
              className={`relative h-6 w-11 shrink-0 rounded-full transition ${highContrast ? 'bg-teal-600' : 'bg-slate-300'}`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${
                  highContrast ? 'left-[1.375rem]' : 'left-0.5'
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={reset}
            className="mt-4 text-xs font-medium text-teal-700 underline-offset-2 hover:underline"
          >
            Restaurar padrão
          </button>
        </div>
      )}
    </div>
  )
}
