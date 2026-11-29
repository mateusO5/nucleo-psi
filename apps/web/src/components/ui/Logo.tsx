// Marca do NúcleoPsi: um "núcleo" (círculo) envolvido por um arco aberto, símbolo de acolhimento.
export function LogoMark({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 40 40" fill="none">
      <rect width="40" height="40" rx="11" fill="#e0b45c" />
      <path d="M27.5 13.5A10 10 0 1 0 27.5 26.5" stroke="#173c40" strokeWidth="3" strokeLinecap="round" />
      <circle cx="20" cy="20" r="3.6" fill="#173c40" />
    </svg>
  )
}
