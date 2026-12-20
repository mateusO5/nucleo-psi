import { ApiError } from '../lib/errors'
import type {
  Appointment,
  AppointmentStatus,
  AttendantDashboardData,
  DashboardData,
  ManagedUser,
  Patient,
  Psychologist,
  PsychologistDashboardData,
  RemindersResponse,
  Role,
  User,
  UserStatus,
} from '../types'
import { loadDemoState, updateDemoState } from './store'
import type { DemoState } from './types'

export const DEMO_SESSION_KEY = 'nucleopsi-demo:session'
export const DEMO_PASSWORD = 'demo123'

type ApiOptions = { method?: string; body?: unknown }

type DemoSession = { userId: number }

function readSession(): User | null {
  try {
    const raw = localStorage.getItem(DEMO_SESSION_KEY)
    if (!raw) return null
    const session = JSON.parse(raw) as Partial<DemoSession>
    if (typeof session.userId !== 'number') return null
    const state = loadDemoState()
    const user = state.users.find((item) => item.id === session.userId)
    if (!user || user.status !== 'ATIVO') return null
    return { id: user.id, name: user.name, email: user.email, role: user.role }
  } catch {
    localStorage.removeItem(DEMO_SESSION_KEY)
    return null
  }
}

function writeSession(user: User) {
  localStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ userId: user.id } satisfies DemoSession))
}

function clearSession() {
  localStorage.removeItem(DEMO_SESSION_KEY)
}

function requireSession() {
  const user = readSession()
  if (!user) throw new ApiError(401, 'UNAUTHORIZED', 'Não autenticado')
  return user
}

function requireRole(user: User, roles: Role[]) {
  if (!roles.includes(user.role)) {
    throw new ApiError(403, 'FORBIDDEN', 'Sem permissão para este recurso')
  }
}

function audit(state: DemoState, user: User, action: string, entity: string, entityId: number | null) {
  const nextId = state.auditEntries.reduce((maximum, item) => Math.max(maximum, item.id), 900) + 1
  state.auditEntries.unshift({
    id: nextId,
    userId: user.id,
    action,
    entity,
    entityId,
    createdAt: new Date().toISOString(),
    user: { name: user.name, email: user.email },
  })
}

function nextId(items: Array<{ id: number }>, fallback: number) {
  return items.reduce((maximum, item) => Math.max(maximum, item.id), fallback) + 1
}

function getUserResponse(user: User) {
  return { user }
}

function parsePath(path: string) {
  const [rawPath, rawQuery = ''] = path.split('?')
  return { rawPath: rawPath.replace(/^\/+/, ''), query: new URLSearchParams(rawQuery) }
}

function paginated<T>(items: T[], page: number, pageSize: number) {
  const start = (page - 1) * pageSize
  return { items: items.slice(start, start + pageSize), total: items.length, page, pageSize }
}

function positiveInt(value: string | null) {
  if (!value) return undefined
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? parsed : undefined
}

function validDateRange(query: URLSearchParams) {
  const from = query.get('from')
  const to = query.get('to')
  if (!from || !to) throw new ApiError(400, 'VALIDATION_ERROR', 'Período inválido')
  const start = new Date(from)
  const end = new Date(to)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'A data inicial deve ser anterior à data final')
  }
  return { start, end }
}

function syncPatientNestedData(state: DemoState) {
  const psychologistById = new Map(state.psychologists.map((item) => [item.id, item]))
  for (const patient of state.patients) {
    const psychologist = psychologistById.get(patient.psychologistId)
    if (psychologist) {
      patient.psychologist = {
        id: psychologist.id,
        crp: psychologist.crp,
        user: { id: psychologist.userId, name: psychologist.user.name, email: psychologist.user.email },
      }
    }
  }
  for (const appointment of state.appointments) {
    const patient = state.patients.find((item) => item.id === appointment.patientId)
    const psychologist = psychologistById.get(appointment.psychologistId)
    if (patient) {
      appointment.patient = {
        id: patient.id,
        name: patient.name,
        status: patient.status,
        psychologistId: patient.psychologistId,
      }
    }
    if (psychologist) {
      appointment.psychologist = {
        id: psychologist.id,
        crp: psychologist.crp,
        user: { id: psychologist.userId, name: psychologist.user.name, email: psychologist.user.email },
      }
    }
  }
}

function isAppointmentStatus(value: unknown): value is AppointmentStatus {
  return typeof value === 'string' &&
    ['AGENDADO', 'CONFIRMADO', 'CANCELADO', 'REALIZADO', 'FALTOU'].includes(value)
}

function getDateRangeBounds() {
  const now = new Date()
  const startOfToday = new Date(now)
  startOfToday.setHours(0, 0, 0, 0)
  const startOfTomorrow = new Date(startOfToday)
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1)
  const endOfToday = new Date(startOfTomorrow)
  return { now, startOfToday, startOfTomorrow, endOfToday }
}

function appointmentConflicts(state: DemoState, psychologistId: number, start: Date, end: Date, excludeId?: number) {
  return state.appointments.some((appointment) =>
    appointment.id !== excludeId &&
    appointment.psychologistId === psychologistId &&
    appointment.status !== 'CANCELADO' &&
    new Date(appointment.startsAt) < end &&
    new Date(appointment.endsAt) > start,
  )
}

export async function demoApi<T = void>(path: string, options: ApiOptions = {}): Promise<T> {
  const method = (options.method ?? 'GET').toUpperCase()
  const { rawPath, query } = parsePath(path)
  const body = options.body as Record<string, unknown> | undefined
  const segments = rawPath.split('/').filter(Boolean)

  if (rawPath === 'auth/login' && method === 'POST') {
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body?.password === 'string' ? body.password : ''
    if (!email || !password) throw new ApiError(400, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos')
    if (password !== DEMO_PASSWORD) throw new ApiError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos')

    const state = loadDemoState()
    const managed = state.users.find((item) => item.email.toLowerCase() === email)
    if (!managed) throw new ApiError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha inválidos')
    if (managed.status !== 'ATIVO') throw new ApiError(403, 'USER_NOT_ACTIVE', 'Usuário inativo ou bloqueado')

    const user: User = { id: managed.id, name: managed.name, email: managed.email, role: managed.role }
    writeSession(user)
    updateDemoState((current) => {
      audit(current, user, 'LOGIN', 'User', user.id)
      return current
    })
    return getUserResponse(user) as T
  }

  if (rawPath === 'auth/logout' && method === 'POST') {
    const user = readSession()
    if (user) {
      updateDemoState((current) => {
        audit(current, user, 'LOGOUT', 'User', user.id)
        return current
      })
    }
    clearSession()
    return undefined as T
  }

  if (rawPath === 'auth/me' && method === 'GET') {
    const user = requireSession()
    return getUserResponse(user) as T
  }

  if (rawPath === 'auth/change-password' && method === 'POST') {
    const user = requireSession()
    const currentPassword = typeof body?.currentPassword === 'string' ? body.currentPassword : ''
    const newPassword = typeof body?.newPassword === 'string' ? body.newPassword : ''
    if (currentPassword !== DEMO_PASSWORD) {
      throw new ApiError(400, 'INVALID_CURRENT_PASSWORD', 'Senha atual incorreta')
    }
    if (newPassword.length < 8 || newPassword.length > 72) {
      throw new ApiError(400, 'VALIDATION_ERROR', 'Nova senha inválida')
    }
    if (newPassword === currentPassword) {
      throw new ApiError(400, 'SAME_PASSWORD', 'A nova senha deve ser diferente da atual')
    }
    updateDemoState((current) => {
      audit(current, user, 'PASSWORD_CHANGE', 'User', user.id)
      return current
    })
    return undefined as T
  }

  const user = requireSession()
  const page = positiveInt(query.get('page')) ?? 1
  const pageSize = Math.min(positiveInt(query.get('pageSize')) ?? 10, 100)
  const search = query.get('search')?.trim().toLowerCase()

  if (segments[0] === 'users') {
    requireRole(user, ['ADMIN'])
    const state = loadDemoState()

    if (segments.length === 1 && method === 'GET') {
      const role = query.get('role')
      const status = query.get('status')
      let items = state.users
      if (search) items = items.filter((item) => item.name.toLowerCase().includes(search) || item.email.toLowerCase().includes(search))
      if (role) items = items.filter((item) => item.role === role)
      if (status) items = items.filter((item) => item.status === status)
      items = [...items].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
      const result = paginated(items, page, pageSize)
      return result as T
    }

    if (segments.length === 2 && method === 'GET') {
      const id = Number(segments[1])
      const managed = state.users.find((item) => item.id === id)
      if (!managed) throw new ApiError(404, 'NOT_FOUND', 'Usuário não encontrado')
      return { user: managed } as T
    }

    if (segments.length === 1 && method === 'POST') {
      const name = typeof body?.name === 'string' ? body.name.trim() : ''
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
      const role = body?.role as Role
      const password = typeof body?.password === 'string' ? body.password : ''
      if (!name || !email || !password || password.length < 8) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Dados do usuário inválidos')
      }
      if (!['ADMIN', 'PSICOLOGO', 'ATENDENTE'].includes(role)) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Perfil inválido')
      }
      if (role === 'PSICOLOGO') {
        throw new ApiError(409, 'PSYCHOLOGIST_PROFILE_REQUIRED', 'Cadastre o psicólogo pela tela de Psicólogos')
      }
      if (state.users.some((item) => item.email.toLowerCase() === email)) {
        throw new ApiError(409, 'EMAIL_IN_USE', 'E-mail já cadastrado')
      }
      let created: ManagedUser | undefined
      updateDemoState((current) => {
        created = {
          id: nextId(current.users, 0),
          name,
          email,
          role,
          status: 'ATIVO',
        }
        current.users.push(created)
        audit(current, user, 'USER_CREATE', 'User', created.id)
        return current
      })
      return { user: created } as T
    }

    if (segments.length === 2 && method === 'PATCH') {
      const id = Number(segments[1])
      const stateBefore = loadDemoState()
      const current = stateBefore.users.find((item) => item.id === id)
      if (!current) throw new ApiError(404, 'NOT_FOUND', 'Usuário não encontrado')
      const changes = body ?? {}
      const nextRole = (changes.role as Role | undefined) ?? current.role
      const nextStatus = (changes.status as UserStatus | undefined) ?? current.status
      if (current.role === 'ADMIN' && current.status === 'ATIVO' &&
          !(nextRole === 'ADMIN' && nextStatus === 'ATIVO')) {
        const otherAdmins = stateBefore.users.filter((item) =>
          item.id !== id && item.role === 'ADMIN' && item.status === 'ATIVO',
        )
        if (otherAdmins.length === 0) {
          throw new ApiError(409, 'LAST_ADMIN', 'Deve existir ao menos um administrador ativo')
        }
      }
      if (current.role === 'PSICOLOGO' && changes.role && changes.role !== 'PSICOLOGO') {
        throw new ApiError(409, 'PSYCHOLOGIST_ROLE_LOCKED', 'Altere o perfil do psicólogo pela gestão de psicólogos')
      }
      if (typeof changes.email === 'string' &&
          stateBefore.users.some((item) => item.id !== id && item.email.toLowerCase() === changes.email?.toString().toLowerCase())) {
        throw new ApiError(409, 'EMAIL_IN_USE', 'E-mail já cadastrado')
      }

      let updated: ManagedUser | undefined
      updateDemoState((currentState) => {
        const item = currentState.users.find((entry) => entry.id === id)
        if (!item) return currentState
        if (typeof changes.name === 'string') item.name = changes.name.trim()
        if (typeof changes.email === 'string') item.email = changes.email.trim().toLowerCase()
        if (changes.role) item.role = changes.role as Role
        if (changes.status) item.status = changes.status as UserStatus
        const psychologist = currentState.psychologists.find((entry) => entry.userId === id)
        if (psychologist) {
          psychologist.user = { ...psychologist.user, name: item.name, email: item.email, status: item.status }
        }
        syncPatientNestedData(currentState)
        updated = { ...item }
        audit(currentState, user, 'USER_UPDATE', 'User', id)
        return currentState
      })
      return { user: updated } as T
    }
  }

  if (segments[0] === 'psychologists') {
    const state = loadDemoState()

    if (segments.length === 2 && segments[1] === 'me' && method === 'GET') {
      requireRole(user, ['PSICOLOGO'])
      const psychologist = state.psychologists.find((item) => item.userId === user.id)
      if (!psychologist) throw new ApiError(404, 'NOT_FOUND', 'Perfil de psicólogo não encontrado')
      return { psychologist } as T
    }

    if (segments.length === 2 && segments[1] === 'me' && method === 'PATCH') {
      requireRole(user, ['PSICOLOGO'])
      const psychologist = state.psychologists.find((item) => item.userId === user.id)
      if (!psychologist) throw new ApiError(404, 'NOT_FOUND', 'Perfil de psicólogo não encontrado')
      let updated: Psychologist | undefined
      updateDemoState((current) => {
        const item = current.psychologists.find((entry) => entry.userId === user.id)!
        if (typeof body?.name === 'string') item.user.name = body.name.trim()
        if (typeof body?.email === 'string') item.user.email = body.email.trim().toLowerCase()
        if (typeof body?.crp === 'string') item.crp = body.crp.trim()
        if ('specialty' in (body ?? {})) item.specialty = (body?.specialty as string | null) || null
        if ('phone' in (body ?? {})) item.phone = (body?.phone as string | null) || null
        if ('bio' in (body ?? {})) item.bio = (body?.bio as string | null) || null
        const managed = current.users.find((entry) => entry.id === user.id)
        if (managed) {
          if (typeof body?.name === 'string') managed.name = body.name.trim()
          if (typeof body?.email === 'string') managed.email = body.email.trim().toLowerCase()
        }
        syncPatientNestedData(current)
        updated = item
        audit(current, user, 'PSYCHOLOGIST_UPDATE', 'Psychologist', item.id)
        return current
      })
      return { psychologist: updated } as T
    }

    requireRole(user, ['ADMIN', 'ATENDENTE'])
    if (segments.length === 1 && method === 'GET') {
      let items = state.psychologists
      if (search) {
        items = items.filter((item) =>
          item.user.name.toLowerCase().includes(search) ||
          item.user.email.toLowerCase().includes(search) ||
          item.crp.toLowerCase().includes(search) ||
          item.specialty?.toLowerCase().includes(search),
        )
      }
      items = [...items].sort((a, b) => a.user.name.localeCompare(b.user.name, 'pt-BR'))
      const result = paginated(items, page, pageSize)
      return result as T
    }
    if (segments.length === 2 && method === 'GET') {
      const id = Number(segments[1])
      const psychologist = state.psychologists.find((item) => item.id === id)
      if (!psychologist) throw new ApiError(404, 'NOT_FOUND', 'Psicólogo não encontrado')
      return { psychologist } as T
    }
    if (segments.length === 1 && method === 'POST') {
      requireRole(user, ['ADMIN'])
      const name = typeof body?.name === 'string' ? body.name.trim() : ''
      const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
      const crp = typeof body?.crp === 'string' ? body.crp.trim() : ''
      if (!name || !email || !crp || typeof body?.password !== 'string' || body.password.length < 8) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Dados do psicólogo inválidos')
      }
      let created: Psychologist | undefined
      updateDemoState((current) => {
        if (current.users.some((item) => item.email.toLowerCase() === email) ||
            current.psychologists.some((item) => item.crp.toLowerCase() === crp.toLowerCase())) {
          throw new ApiError(409, 'EMAIL_IN_USE', 'E-mail ou CRP já cadastrado')
        }
        const userId = nextId(current.users, 0)
        const psychologistId = nextId(current.psychologists, 9)
        const managed: ManagedUser = { id: userId, name, email, role: 'PSICOLOGO', status: 'ATIVO' }
        current.users.push(managed)
        created = {
          id: psychologistId,
          userId,
          crp,
          specialty: typeof body.specialty === 'string' ? body.specialty : null,
          phone: typeof body.phone === 'string' ? body.phone : null,
          bio: typeof body.bio === 'string' ? body.bio : null,
          user: { id: userId, name, email, status: 'ATIVO' },
        }
        current.psychologists.push(created)
        audit(current, user, 'PSYCHOLOGIST_CREATE', 'Psychologist', psychologistId)
        return current
      })
      return { psychologist: created } as T
    }
    if (segments.length === 2 && method === 'PATCH') {
      requireRole(user, ['ADMIN'])
      const id = Number(segments[1])
      let updated: Psychologist | undefined
      updateDemoState((current) => {
        const psychologist = current.psychologists.find((item) => item.id === id)
        if (!psychologist) throw new ApiError(404, 'NOT_FOUND', 'Psicólogo não encontrado')
        const managed = current.users.find((item) => item.id === psychologist.userId)!
        if (typeof body?.name === 'string') {
          psychologist.user.name = body.name.trim()
          managed.name = body.name.trim()
        }
        if (typeof body?.email === 'string') {
          psychologist.user.email = body.email.trim().toLowerCase()
          managed.email = body.email.trim().toLowerCase()
        }
        if (typeof body?.crp === 'string') psychologist.crp = body.crp.trim()
        if ('specialty' in (body ?? {})) psychologist.specialty = (body?.specialty as string | null) || null
        if ('phone' in (body ?? {})) psychologist.phone = (body?.phone as string | null) || null
        if ('bio' in (body ?? {})) psychologist.bio = (body?.bio as string | null) || null
        syncPatientNestedData(current)
        updated = psychologist
        audit(current, user, 'PSYCHOLOGIST_UPDATE', 'Psychologist', id)
        return current
      })
      return { psychologist: updated } as T
    }
  }

  if (segments[0] === 'patients') {
    const state = loadDemoState()

    if (segments.length === 1 && method === 'GET') {
      let items = [...state.patients]
      if (user.role === 'PSICOLOGO') {
        const psychologist = state.psychologists.find((item) => item.userId === user.id)
        items = psychologist
          ? items.filter((item) => item.psychologistId === psychologist.id)
          : []
      } else {
        const psychologistId = positiveInt(query.get('psychologistId'))
        if (psychologistId) items = items.filter((item) => item.psychologistId === psychologistId)
      }
      const status = query.get('status')
      if (status) items = items.filter((item) => item.status === status)
      if (search) {
        items = items.filter((item) =>
          item.name.toLowerCase().includes(search) ||
          item.email?.toLowerCase().includes(search) ||
          item.phone?.toLowerCase().includes(search),
        )
      }
      items.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'))
      const result = paginated(items, page, pageSize)
      return result as T
    }

    if (segments.length === 2 && method === 'GET') {
      const id = Number(segments[1])
      const patient = state.patients.find((item) => item.id === id)
      if (!patient) throw new ApiError(404, 'NOT_FOUND', 'Paciente não encontrado')
      if (user.role === 'PSICOLOGO') {
        const psychologist = state.psychologists.find((item) => item.userId === user.id)
        if (!psychologist || patient.psychologistId !== psychologist.id) {
          throw new ApiError(404, 'NOT_FOUND', 'Paciente não encontrado')
        }
      }
      return { patient } as T
    }

    if (segments.length === 1 && method === 'POST') {
      requireRole(user, ['ADMIN', 'ATENDENTE'])
      const name = typeof body?.name === 'string' ? body.name.trim() : ''
      const psychologistId = typeof body?.psychologistId === 'number'
        ? body.psychologistId
        : Number(body?.psychologistId)
      if (!name || !Number.isInteger(psychologistId) || psychologistId <= 0) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Dados do paciente inválidos')
      }
      const psychologist = state.psychologists.find((item) => item.id === psychologistId)
      if (!psychologist) throw new ApiError(404, 'PSYCHOLOGIST_NOT_FOUND', 'Psicólogo não encontrado')
      let created: Patient | undefined
      updateDemoState((current) => {
        const psychologistNow = current.psychologists.find((item) => item.id === psychologistId)!
        created = {
          id: nextId(current.patients, 99),
          name,
          email: typeof body?.email === 'string' && body.email ? body.email.trim().toLowerCase() : null,
          phone: typeof body?.phone === 'string' && body.phone ? body.phone.trim() : null,
          birthDate: typeof body?.birthDate === 'string' && body.birthDate ? body.birthDate : null,
          status: 'ATIVO',
          psychologistId,
          psychologist: {
            id: psychologistNow.id,
            crp: psychologistNow.crp,
            user: { id: psychologistNow.userId, name: psychologistNow.user.name, email: psychologistNow.user.email },
          },
        }
        current.patients.push(created)
        audit(current, user, 'PATIENT_CREATE', 'Patient', created.id)
        return current
      })
      return { patient: created } as T
    }

    if (segments.length === 2 && method === 'PATCH') {
      const id = Number(segments[1])
      let updated: Patient | undefined
      updateDemoState((current) => {
        const patient = current.patients.find((item) => item.id === id)
        if (!patient) throw new ApiError(404, 'NOT_FOUND', 'Paciente não encontrado')
        if (user.role === 'PSICOLOGO') {
          const psychologist = current.psychologists.find((item) => item.userId === user.id)
          if (!psychologist || patient.psychologistId !== psychologist.id) {
            throw new ApiError(404, 'NOT_FOUND', 'Paciente não encontrado')
          }
        }
        if (typeof body?.name === 'string') patient.name = body.name.trim()
        if ('email' in (body ?? {})) patient.email = typeof body?.email === 'string' && body.email ? body.email.trim().toLowerCase() : null
        if ('phone' in (body ?? {})) patient.phone = typeof body?.phone === 'string' && body.phone ? body.phone.trim() : null
        if ('birthDate' in (body ?? {})) patient.birthDate = typeof body?.birthDate === 'string' && body.birthDate ? body.birthDate : null
        if (user.role !== 'PSICOLOGO') {
          if (typeof body?.status === 'string' && ['ATIVO', 'INATIVO'].includes(body.status)) {
            patient.status = body.status as Patient['status']
          }
          if (typeof body?.psychologistId === 'number' || (typeof body?.psychologistId === 'string' && body.psychologistId)) {
            const psychologistId = Number(body.psychologistId)
            if (!current.psychologists.some((item) => item.id === psychologistId)) {
              throw new ApiError(404, 'PSYCHOLOGIST_NOT_FOUND', 'Psicólogo não encontrado')
            }
            patient.psychologistId = psychologistId
          }
        }
        syncPatientNestedData(current)
        updated = patient
        audit(current, user, 'PATIENT_UPDATE', 'Patient', id)
        return current
      })
      return { patient: updated } as T
    }
  }

  if (segments[0] === 'appointments') {
    if (segments.length === 1 && method === 'GET') {
      const { start, end } = validDateRange(query)
      let items = loadDemoState().appointments.filter((appointment) => {
        const startsAt = new Date(appointment.startsAt)
        return startsAt >= start && startsAt < end
      })
      if (user.role === 'PSICOLOGO') {
        const psychologist = loadDemoState().psychologists.find((item) => item.userId === user.id)
        items = psychologist
          ? items.filter((item) => item.psychologistId === psychologist.id)
          : []
      } else {
        const psychologistId = positiveInt(query.get('psychologistId'))
        if (psychologistId) items = items.filter((item) => item.psychologistId === psychologistId)
      }
      const patientId = positiveInt(query.get('patientId'))
      if (patientId) items = items.filter((item) => item.patientId === patientId)
      const status = query.get('status')
      if (status && isAppointmentStatus(status)) items = items.filter((item) => item.status === status)
      items.sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
      const result = paginated(items, page, Math.min(pageSize, 100))
      return result as T
    }

    if (segments.length === 2 && method === 'GET') {
      const id = Number(segments[1])
      const state = loadDemoState()
      const appointment = state.appointments.find((item) => item.id === id)
      if (!appointment) throw new ApiError(404, 'NOT_FOUND', 'Atendimento não encontrado')
      if (user.role === 'PSICOLOGO') {
        const psychologist = state.psychologists.find((item) => item.userId === user.id)
        if (!psychologist || appointment.psychologistId !== psychologist.id) {
          throw new ApiError(404, 'NOT_FOUND', 'Atendimento não encontrado')
        }
      }
      return { appointment } as T
    }

    if (segments.length === 1 && method === 'POST') {
      requireRole(user, ['ADMIN', 'ATENDENTE'])
      const patientId = Number(body?.patientId)
      const psychologistId = Number(body?.psychologistId)
      const start = new Date(typeof body?.startsAt === 'string' ? body.startsAt : '')
      const end = new Date(typeof body?.endsAt === 'string' ? body.endsAt : '')
      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
        throw new ApiError(400, 'VALIDATION_ERROR', 'O término deve ser posterior ao início')
      }
      let created: Appointment | undefined
      updateDemoState((state) => {
        const patient = state.patients.find((item) => item.id === patientId)
        if (!patient) throw new ApiError(404, 'PATIENT_NOT_FOUND', 'Paciente não encontrado')
        if (patient.status !== 'ATIVO') {
          throw new ApiError(409, 'PATIENT_INACTIVE', 'Paciente inativo não pode receber novos agendamentos')
        }
        if (patient.psychologistId !== psychologistId) {
          throw new ApiError(409, 'PATIENT_PSYCHOLOGIST_MISMATCH', 'O paciente não está vinculado a esse psicólogo')
        }
        const psychologist = state.psychologists.find((item) => item.id === psychologistId)
        if (!psychologist) throw new ApiError(404, 'PSYCHOLOGIST_NOT_FOUND', 'Psicólogo não encontrado')
        if (appointmentConflicts(state, psychologistId, start, end)) {
          throw new ApiError(409, 'APPOINTMENT_CONFLICT', 'O psicólogo já possui um atendimento nesse horário')
        }
        created = {
          id: nextId(state.appointments, 499),
          patientId,
          psychologistId,
          startsAt: start.toISOString(),
          endsAt: end.toISOString(),
          status: 'AGENDADO',
          notes: typeof body?.notes === 'string' && body.notes ? body.notes.trim() : null,
          confirmedById: null,
          confirmedAt: null,
          patient: { id: patient.id, name: patient.name, status: patient.status, psychologistId: patient.psychologistId },
          psychologist: {
            id: psychologist.id,
            crp: psychologist.crp,
            user: { id: psychologist.userId, name: psychologist.user.name, email: psychologist.user.email },
          },
        }
        state.appointments.push(created)
        audit(state, user, 'APPOINTMENT_CREATE', 'Appointment', created.id)
        return state
      })
      return { appointment: created } as T
    }

    if (segments.length === 2 && method === 'PATCH') {
      requireRole(user, ['ADMIN', 'ATENDENTE'])
      const id = Number(segments[1])
      let updated: Appointment | undefined
      updateDemoState((state) => {
        const appointment = state.appointments.find((item) => item.id === id)
        if (!appointment) throw new ApiError(404, 'NOT_FOUND', 'Atendimento não encontrado')
        if (appointment.status !== 'AGENDADO') {
          throw new ApiError(409, 'INVALID_TRANSITION', 'Somente atendimentos agendados podem ser alterados')
        }
        const patientId = typeof body?.patientId === 'number' ? body.patientId : appointment.patientId
        const psychologistId = typeof body?.psychologistId === 'number' ? body.psychologistId : appointment.psychologistId
        const start = typeof body?.startsAt === 'string' ? new Date(body.startsAt) : new Date(appointment.startsAt)
        const end = typeof body?.endsAt === 'string' ? new Date(body.endsAt) : new Date(appointment.endsAt)
        if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start >= end) {
          throw new ApiError(400, 'INVALID_TIME_RANGE', 'O término deve ser posterior ao início')
        }
        const patient = state.patients.find((item) => item.id === patientId)
        if (!patient) throw new ApiError(404, 'PATIENT_NOT_FOUND', 'Paciente não encontrado')
        if (patient.status !== 'ATIVO') throw new ApiError(409, 'PATIENT_INACTIVE', 'Paciente inativo não pode receber novos agendamentos')
        if (patient.psychologistId !== psychologistId) {
          throw new ApiError(409, 'PATIENT_PSYCHOLOGIST_MISMATCH', 'O paciente não está vinculado a esse psicólogo')
        }
        if (!state.psychologists.some((item) => item.id === psychologistId)) {
          throw new ApiError(404, 'PSYCHOLOGIST_NOT_FOUND', 'Psicólogo não encontrado')
        }
        if (appointmentConflicts(state, psychologistId, start, end, id)) {
          throw new ApiError(409, 'APPOINTMENT_CONFLICT', 'O psicólogo já possui um atendimento nesse horário')
        }
        appointment.patientId = patientId
        appointment.psychologistId = psychologistId
        appointment.startsAt = start.toISOString()
        appointment.endsAt = end.toISOString()
        if ('notes' in (body ?? {})) appointment.notes = typeof body?.notes === 'string' && body.notes ? body.notes.trim() : null
        syncPatientNestedData(state)
        updated = appointment
        audit(state, user, 'APPOINTMENT_UPDATE', 'Appointment', id)
        return state
      })
      return { appointment: updated } as T
    }

    if (segments.length === 3 && segments[2] === 'status' && method === 'POST') {
      const id = Number(segments[1])
      const nextStatus = body?.status
      if (!isAppointmentStatus(nextStatus) || nextStatus === 'AGENDADO') {
        throw new ApiError(400, 'VALIDATION_ERROR', 'Status inválido')
      }
      let updated: Appointment | undefined
      updateDemoState((state) => {
        const appointment = state.appointments.find((item) => item.id === id)
        if (!appointment) throw new ApiError(404, 'NOT_FOUND', 'Atendimento não encontrado')
        if (user.role === 'PSICOLOGO') {
          const psychologist = state.psychologists.find((item) => item.userId === user.id)
          if (!psychologist || appointment.psychologistId !== psychologist.id) {
            throw new ApiError(404, 'NOT_FOUND', 'Atendimento não encontrado')
          }
        } else if (nextStatus !== 'CANCELADO') {
          throw new ApiError(403, 'FORBIDDEN', 'Somente o psicólogo responsável pode atualizar o atendimento')
        }
        const validTransitions: Record<AppointmentStatus, AppointmentStatus[]> = {
          AGENDADO: ['CONFIRMADO', 'CANCELADO'],
          CONFIRMADO: ['REALIZADO', 'FALTOU', 'CANCELADO'],
          CANCELADO: [],
          REALIZADO: [],
          FALTOU: [],
        }
        if (!validTransitions[appointment.status].includes(nextStatus)) {
          throw new ApiError(409, 'INVALID_TRANSITION', `Não é possível alterar de ${appointment.status} para ${nextStatus}`)
        }
        appointment.status = nextStatus
        if (nextStatus === 'CONFIRMADO') {
          appointment.confirmedById = user.id
          appointment.confirmedAt = new Date().toISOString()
        }
        updated = appointment
        audit(state, user, nextStatus === 'CANCELADO' ? 'APPOINTMENT_CANCEL' : 'APPOINTMENT_STATUS', 'Appointment', id)
        return state
      })
      return { appointment: updated } as T
    }
  }

  if (segments[0] === 'dashboard' && method === 'GET') {
    requireRole(user, ['ADMIN'])
    const state = loadDemoState()
    const { startOfToday, endOfToday, now } = getDateRangeBounds()
    const users = { ATIVO: 0, INATIVO: 0, BLOQUEADO: 0 } satisfies Record<UserStatus, number>
    for (const managed of state.users) users[managed.status]++
    const activePatients = state.patients.filter((item) => item.status === 'ATIVO').length
    const appointmentsToday = state.appointments.filter((item) =>
      new Date(item.startsAt) >= startOfToday &&
      new Date(item.startsAt) < endOfToday &&
      item.status !== 'CANCELADO',
    ).length
    const pendingConfirmation = state.appointments.filter((item) =>
      item.status === 'AGENDADO' && new Date(item.startsAt) >= now,
    ).length
    const todayAppointments = state.appointments
      .filter((item) => new Date(item.startsAt) >= startOfToday && new Date(item.startsAt) < endOfToday)
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
      .slice(0, 5)
      .map((item) => ({
        id: item.id,
        startsAt: item.startsAt,
        status: item.status,
        patient: { name: item.patient.name },
        psychologist: { user: { name: item.psychologist.user.name } },
      }))
    const recentActivities = [...state.auditEntries]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5)
      .map((item) => {
        const descriptions: Record<string, string> = {
          PATIENT_CREATE: 'Novo paciente cadastrado',
          PATIENT_UPDATE: 'Cadastro de paciente atualizado',
          USER_CREATE: 'Novo usuário cadastrado',
          USER_UPDATE: 'Cadastro de usuário atualizado',
          PSYCHOLOGIST_CREATE: 'Novo psicólogo cadastrado',
          PSYCHOLOGIST_UPDATE: 'Cadastro de psicólogo atualizado',
          APPOINTMENT_CREATE: 'Novo atendimento agendado',
          APPOINTMENT_UPDATE: 'Agendamento atualizado',
          APPOINTMENT_CANCEL: 'Atendimento cancelado',
          APPOINTMENT_STATUS: 'Status do atendimento atualizado',
          LOGIN: 'Usuário autenticado',
          LOGOUT: 'Usuário saiu do sistema',
        }
        return {
          id: item.id,
          description: descriptions[item.action] ?? 'Atividade administrativa atualizada',
          category: item.entity === 'Patient' ? 'patient' as const
            : item.entity === 'Psychologist' ? 'psychologist' as const
              : item.entity === 'Appointment' ? 'appointment' as const
                : 'user' as const,
          createdAt: item.createdAt,
          user: item.user,
        }
      })
    return {
      users,
      activePatients,
      appointmentsToday,
      pendingConfirmation,
      todayAppointments,
      recentActivities,
    } satisfies DashboardData as T
  }

  if (segments[0] === 'psychologist-dashboard' && method === 'GET') {
    requireRole(user, ['PSICOLOGO'])
    const state = loadDemoState()
    const psychologist = state.psychologists.find((item) => item.userId === user.id)
    if (!psychologist) throw new ApiError(404, 'PSYCHOLOGIST_NOT_FOUND', 'Perfil de psicólogo não encontrado')
    const { startOfToday, endOfToday, now } = getDateRangeBounds()
    const nextSevenDays = new Date(now)
    nextSevenDays.setDate(nextSevenDays.getDate() + 7)
    const ownAppointments = state.appointments.filter((item) => item.psychologistId === psychologist.id)
    const activePatients = state.patients.filter((item) =>
      item.psychologistId === psychologist.id && item.status === 'ATIVO',
    ).length
    const appointmentsToday = ownAppointments.filter((item) =>
      new Date(item.startsAt) >= startOfToday &&
      new Date(item.startsAt) < endOfToday &&
      item.status !== 'CANCELADO',
    ).length
    const pendingConfirmation = ownAppointments.filter((item) =>
      item.status === 'AGENDADO' && new Date(item.startsAt) >= now,
    ).length
    const appointmentsNextSevenDays = ownAppointments.filter((item) =>
      new Date(item.startsAt) >= now &&
      new Date(item.startsAt) < nextSevenDays &&
      item.status !== 'CANCELADO',
    ).length
    const todayAppointments = ownAppointments
      .filter((item) => new Date(item.startsAt) >= startOfToday && new Date(item.startsAt) < endOfToday)
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
      .slice(0, 5)
      .map((item) => ({
        id: item.id,
        startsAt: item.startsAt,
        endsAt: item.endsAt,
        status: item.status,
        patient: { name: item.patient.name },
      }))
    const pendingAppointments = ownAppointments
      .filter((item) => item.status === 'AGENDADO' && new Date(item.startsAt) >= now)
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
      .slice(0, 5)
      .map((item) => ({
        id: item.id,
        startsAt: item.startsAt,
        endsAt: item.endsAt,
        status: item.status,
        patient: { name: item.patient.name },
      }))
    const upcomingAppointments = ownAppointments
      .filter((item) => new Date(item.startsAt) >= now && item.status !== 'CANCELADO')
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
      .slice(0, 5)
      .map((item) => ({
        id: item.id,
        startsAt: item.startsAt,
        endsAt: item.endsAt,
        status: item.status,
        patient: { name: item.patient.name },
      }))
    return {
      activePatients,
      appointmentsToday,
      pendingConfirmation,
      appointmentsNextSevenDays,
      todayAppointments,
      pendingAppointments,
      upcomingAppointments,
    } satisfies PsychologistDashboardData as T
  }

  if (segments[0] === 'attendant-dashboard' && method === 'GET') {
    requireRole(user, ['ATENDENTE'])
    const state = loadDemoState()
    const { startOfToday, endOfToday, now } = getDateRangeBounds()
    const activePatients = state.patients.filter((item) => item.status === 'ATIVO').length
    const activePsychologists = state.psychologists.filter((item) =>
      state.users.find((managed) => managed.id === item.userId)?.status === 'ATIVO',
    ).length
    const appointmentsToday = state.appointments.filter((item) =>
      new Date(item.startsAt) >= startOfToday &&
      new Date(item.startsAt) < endOfToday &&
      item.status !== 'CANCELADO',
    ).length
    const pendingConfirmation = state.appointments.filter((item) =>
      item.status === 'AGENDADO' && new Date(item.startsAt) >= now,
    ).length
    const todayAppointments = state.appointments
      .filter((item) => new Date(item.startsAt) >= startOfToday && new Date(item.startsAt) < endOfToday)
      .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
      .slice(0, 6)
      .map((item) => ({
        id: item.id,
        startsAt: item.startsAt,
        status: item.status,
        patient: { name: item.patient.name },
        psychologist: { user: { name: item.psychologist.user.name } },
      }))
    return {
      activePatients,
      activePsychologists,
      appointmentsToday,
      pendingConfirmation,
      todayAppointments,
    } satisfies AttendantDashboardData as T
  }

  if (segments[0] === 'reminders' && method === 'GET') {
    const state = loadDemoState()
    const { now, startOfTomorrow, endOfToday } = getDateRangeBounds()
    const stateAppointments = state.appointments
    let items = stateAppointments.filter((item) =>
      item.status === 'AGENDADO' &&
      new Date(item.startsAt) >= now &&
      new Date(item.startsAt) < endOfToday,
    )
    if (user.role === 'PSICOLOGO') {
      const psychologist = state.psychologists.find((item) => item.userId === user.id)
      items = psychologist
        ? items.filter((item) => item.psychologistId === psychologist.id)
        : []
    }
    const tomorrowItems = stateAppointments.filter((item) =>
      item.status === 'AGENDADO' &&
      new Date(item.startsAt) >= startOfTomorrow &&
      new Date(item.startsAt) < new Date(startOfTomorrow.getTime() + 24 * 60 * 60 * 1000),
    )
    let tomorrow = tomorrowItems
    if (user.role === 'PSICOLOGO') {
      const psychologist = state.psychologists.find((item) => item.userId === user.id)
      tomorrow = psychologist
        ? tomorrow.filter((item) => item.psychologistId === psychologist.id)
        : []
    }
    const combined = [
      ...items,
      ...tomorrow.map((item) => item),
    ].sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    const result = combined.map((item) => ({
      id: item.id,
      startsAt: item.startsAt,
      endsAt: item.endsAt,
      patient: { name: item.patient.name },
      psychologist: { user: { name: item.psychologist.user.name } },
    }))
    const todayCount = items.length
    return {
      items: result,
      today: todayCount,
      tomorrow: tomorrow.length,
      total: result.length,
    } satisfies RemindersResponse as T
  }

  if (segments[0] === 'audit-logs' && method === 'GET') {
    requireRole(user, ['ADMIN'])
    const state = loadDemoState()
    let items = [...state.auditEntries]
    const userId = positiveInt(query.get('userId'))
    if (userId) items = items.filter((item) => item.userId === userId)
    const action = query.get('action')
    if (action) items = items.filter((item) => item.action.toUpperCase() === action.toUpperCase())
    const entity = query.get('entity')
    if (entity) items = items.filter((item) => item.entity === entity)
    const from = query.get('from')
    const to = query.get('to')
    if (from) items = items.filter((item) => new Date(item.createdAt) >= new Date(`${from}T00:00:00.000Z`))
    if (to) items = items.filter((item) => new Date(item.createdAt) < new Date(`${to}T24:00:00.000Z`))
    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    const size = positiveInt(query.get('pageSize')) ?? 20
    const result = paginated(items, page, size)
    return result as T
  }

  throw new ApiError(404, 'NOT_FOUND', 'A rota solicitada não foi encontrada')
}
