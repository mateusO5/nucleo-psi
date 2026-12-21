import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/auth-context'
import { api } from '../../lib/api'
import { roleLabels, type RemindersResponse, type Role } from '../../types'
import { REMINDERS_CHANGED_EVENT } from '../reminders/RemindersBanner'
import { Icon, type IconName } from '../ui/Icon'
import { LogoMark } from '../ui/Logo'
import { useToast } from '../ui/toast-context'
import { AccessibilityMenu } from './AccessibilityMenu'
import { isDemoModeEnabled } from '../../lib/api'
import { restoreDemoInitialData } from '../../demo/reset'
import {
  DEMO_STORAGE_STATUS_EVENT,
  hasDemoStorageWriteFailure,
  type DemoStorageStatusDetail,
} from '../../demo/store'
import { Modal } from '../ui/Modal'
import { Button } from '../ui/Button'

type NavItem = { to: string; label: string; icon: IconName; roles?: Role[] }

// Sem `roles`, o item aparece para todos os perfis.
const navItems: NavItem[] = [
  { to: '/', label: 'Início', icon: 'home' },
  { to: '/agenda', label: 'Agenda', icon: 'calendar', roles: ['ADMIN', 'ATENDENTE', 'PSICOLOGO'] },
  { to: '/pacientes', label: 'Pacientes', icon: 'heart', roles: ['ADMIN', 'ATENDENTE', 'PSICOLOGO'] },
  { to: '/psicologos', label: 'Psicólogos', icon: 'psychologist', roles: ['ADMIN', 'ATENDENTE'] },
  { to: '/minha-agenda', label: 'Minha área', icon: 'clipboard', roles: ['PSICOLOGO'] },
  { to: '/meu-perfil', label: 'Meu perfil', icon: 'user', roles: ['PSICOLOGO'] },
  { to: '/usuarios', label: 'Usuários', icon: 'users', roles: ['ADMIN'] },
  { to: '/auditoria', label: 'Auditoria', icon: 'shield', roles: ['ADMIN'] },
  { to: '/minha-conta', label: 'Minha conta', icon: 'lock' },
]

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '')).toUpperCase()
}

function SidebarContent({
  onNavigate,
  onLogout,
  logoutPending,
  onRestoreDemo,
  pending,
}: {
  onNavigate?: () => void
  onLogout: () => void
  logoutPending: boolean
  onRestoreDemo?: () => void
  pending: number
}) {
  const { user } = useAuth()
  const visibleItems = navItems.filter((item) => !item.roles || (user && item.roles.includes(user.role)))

  return (
    <div className="flex h-full flex-col bg-linear-to-b from-teal-900 to-teal-950 text-teal-100">
      <div className="flex items-center gap-3 px-5 py-5">
        <LogoMark />
        <div className="leading-tight">
          <p className="text-lg font-bold tracking-tight text-white">NúcleoPsi</p>
          <p className="text-xs text-teal-300">Gestão em Psicologia</p>
        </div>
      </div>

      <nav aria-label="Navegação principal" className="flex-1 overflow-y-auto px-3 py-2">
        <ul className="space-y-1">
          {visibleItems.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.to === '/'}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    isActive ? 'bg-white/10 text-white' : 'text-teal-100 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-r bg-sand-500" />
                    )}
                    <Icon name={item.icon} className={`h-5 w-5 ${isActive ? 'text-sand-300' : 'text-teal-300'}`} />
                    {item.label}
                    {item.to === '/agenda' && pending > 0 && (
                      <span className="ml-auto rounded-full bg-sand-500 px-2 py-0.5 text-xs font-bold text-teal-950">
                        {pending}
                        <span className="sr-only"> atendimentos aguardando confirmação</span>
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="space-y-2 border-t border-white/10 p-3">
        <AccessibilityMenu />
        {isDemoModeEnabled() && onRestoreDemo && (
          <button
            type="button"
            onClick={onRestoreDemo}
            className="w-full rounded-lg border border-teal-600/60 px-3 py-2 text-left text-xs font-semibold text-teal-100 transition hover:bg-white/10"
          >
            Restaurar demonstração
          </button>
        )}
        <div className="flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2.5">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sand-300 text-sm font-bold text-teal-900"
          >
            {user ? initials(user.name) : ''}
          </span>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
            <p className="truncate text-xs text-teal-300">{user && roleLabels[user.role]}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          disabled={logoutPending}
          aria-busy={logoutPending}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-teal-100 transition hover:bg-white/10 hover:text-white disabled:cursor-wait disabled:opacity-60"
        >
          <Icon name="logout" />
          Sair
        </button>
      </div>
    </div>
  )
}

export function Layout() {
  const { logout } = useAuth()
  const toast = useToast()
  const location = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [logoutPending, setLogoutPending] = useState(false)
  const [pending, setPending] = useState(0)
  const [restoreModalOpen, setRestoreModalOpen] = useState(false)
  const [contentVersion, setContentVersion] = useState(0)
  const [storageWarning, setStorageWarning] = useState(
    () => isDemoModeEnabled() && hasDemoStorageWriteFailure(),
  )
  const logoutInProgress = useRef(false)

  async function handleLogout() {
    if (logoutInProgress.current) return
    logoutInProgress.current = true
    setLogoutPending(true)
    setDrawerOpen(false)
    try {
      await logout()
    } catch {
      logoutInProgress.current = false
      setLogoutPending(false)
      toast('Não foi possível encerrar a sessão', 'error')
    }
  }

  function openRestoreConfirmation() {
    setDrawerOpen(false)
    setRestoreModalOpen(true)
  }

  function restoreDemo() {
    restoreDemoInitialData()
    setRestoreModalOpen(false)
    setContentVersion((current) => current + 1)
    toast('Dados da demonstração restaurados', 'success')
  }

  // Fecha o menu no celular ao trocar de página ou ao pressionar Esc.
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (!isDemoModeEnabled()) return

    function updateStorageWarning(event: Event) {
      const { writeFailed } = (event as CustomEvent<DemoStorageStatusDetail>).detail
      setStorageWarning(writeFailed)
    }

    window.addEventListener(DEMO_STORAGE_STATUS_EVENT, updateStorageWarning)
    return () => window.removeEventListener(DEMO_STORAGE_STATUS_EVENT, updateStorageWarning)
  }, [])

  // Contador de atendimentos aguardando confirmação (lembretes). Atualiza ao navegar e ao confirmar.
  useEffect(() => {
    let ignore = false
    function load() {
      api<RemindersResponse>('/reminders')
        .then((result) => {
          if (!ignore) setPending(result.total)
        })
        .catch(() => {
          if (!ignore) setPending(0)
        })
    }
    load()
    window.addEventListener(REMINDERS_CHANGED_EVENT, load)
    return () => {
      ignore = true
      window.removeEventListener(REMINDERS_CHANGED_EVENT, load)
    }
  }, [location.pathname])

  useEffect(() => {
    if (!drawerOpen) return
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [drawerOpen])

  return (
    <div className="min-h-screen bg-canvas">
      {isDemoModeEnabled() && storageWarning && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-14 left-3 z-[70] max-w-[calc(100vw-1.5rem)] rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 shadow-lg"
        >
          As alterações podem não ser preservadas após atualizar a página.
        </div>
      )}
      {isDemoModeEnabled() && (
        <div
          role="status"
          className="fixed bottom-3 left-3 z-[70] rounded-full border border-teal-700/20 bg-teal-950 px-3 py-1.5 text-xs font-semibold text-teal-50 shadow-lg"
        >
          Ambiente de demonstração — dados fictícios
        </div>
      )}
      <a
        href="#conteudo"
        className="sr-only z-[60] rounded-md bg-white px-4 py-2 text-sm font-medium text-teal-800 shadow focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Ir para o conteúdo
      </a>

      {/* Barra superior (celular e tablet) */}
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-teal-800 bg-teal-900 px-4 text-white lg:hidden">
        <button
          type="button"
          aria-label="Abrir menu"
          aria-expanded={drawerOpen}
          aria-controls="menu-lateral"
          onClick={() => setDrawerOpen(true)}
          className="-ml-2 rounded-lg p-2 hover:bg-white/10"
        >
          <Icon name="menu" className="h-6 w-6" />
        </button>
        <LogoMark className="h-7 w-7" />
        <span className="text-base font-bold tracking-tight">NúcleoPsi</span>
      </header>

      {/* Menu lateral fixo (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 lg:block">
        <SidebarContent
          onLogout={handleLogout}
          logoutPending={logoutPending}
          onRestoreDemo={openRestoreConfirmation}
          pending={pending}
        />
      </aside>

      {/* Menu lateral deslizante (celular e tablet) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <aside id="menu-lateral" role="dialog" aria-modal="true" aria-label="Menu" className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-2xl">
            <button
              type="button"
              aria-label="Fechar menu"
              onClick={() => setDrawerOpen(false)}
              className="absolute right-3 top-4 z-10 rounded-lg p-1.5 text-teal-100 hover:bg-white/10"
            >
              <Icon name="close" />
            </button>
            <SidebarContent
              onNavigate={() => setDrawerOpen(false)}
              onLogout={handleLogout}
              logoutPending={logoutPending}
              onRestoreDemo={openRestoreConfirmation}
              pending={pending}
            />
          </aside>
        </div>
      )}

      <main id="conteudo" tabIndex={-1} className="focus:outline-none lg:pl-64">
        <div key={contentVersion} className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
          <Outlet />
        </div>
      </main>
      {isDemoModeEnabled() && (
        <Modal
          title="Restaurar demonstração"
          open={restoreModalOpen}
          onClose={() => setRestoreModalOpen(false)}
        >
          <p className="text-sm leading-relaxed text-slate-600">
            Todas as alterações feitas na demonstração serão perdidas e os dados fictícios iniciais serão restaurados.
            O perfil conectado será preservado.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setRestoreModalOpen(false)}>
              Cancelar
            </Button>
            <Button variant="danger" type="button" onClick={restoreDemo}>
              Restaurar dados
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
