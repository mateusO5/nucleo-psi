import type { ReactNode } from 'react'

type Tone = 'green' | 'gray' | 'red' | 'blue' | 'yellow'

const tones: Record<Tone, string> = {
  green: 'bg-green-100 text-green-800',
  gray: 'bg-slate-100 text-slate-700',
  red: 'bg-red-100 text-red-800',
  blue: 'bg-blue-100 text-blue-800',
  yellow: 'bg-yellow-100 text-yellow-800',
}

export function Badge({ tone = 'gray', children }: { tone?: Tone; children: ReactNode }) {
  return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>
}
