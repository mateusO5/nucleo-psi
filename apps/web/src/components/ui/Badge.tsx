import type { ReactNode } from 'react'

type Tone = 'green' | 'gray' | 'red' | 'blue' | 'yellow'

const tones: Record<Tone, { box: string; dot: string }> = {
  green: { box: 'bg-green-100 text-green-800', dot: 'bg-green-600' },
  gray: { box: 'bg-slate-100 text-slate-700', dot: 'bg-slate-500' },
  red: { box: 'bg-red-100 text-red-800', dot: 'bg-red-600' },
  blue: { box: 'bg-blue-100 text-blue-800', dot: 'bg-blue-600' },
  yellow: { box: 'bg-yellow-100 text-yellow-800', dot: 'bg-yellow-600' },
}

// O ponto colorido reforça o status sem depender só da cor do texto.
export function Badge({ tone = 'gray', children }: { tone?: Tone; children: ReactNode }) {
  const style = tones[tone]
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${style.box}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {children}
    </span>
  )
}
