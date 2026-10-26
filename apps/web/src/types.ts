export type Role = 'ADMIN' | 'PSICOLOGO' | 'ATENDENTE'

export type User = { id: number; name: string; email: string; role: Role }

export const roleLabels: Record<Role, string> = {
  ADMIN: 'Administrador',
  PSICOLOGO: 'Psicólogo',
  ATENDENTE: 'Atendente',
}

export type UserStatus = 'ATIVO' | 'INATIVO' | 'BLOQUEADO'

export const statusLabels: Record<UserStatus, string> = {
  ATIVO: 'Ativo',
  INATIVO: 'Inativo',
  BLOQUEADO: 'Bloqueado',
}

export type ManagedUser = User & { status: UserStatus }

export type UsersResponse = { items: ManagedUser[]; total: number; page: number; pageSize: number }

export type Psychologist = {
  id: number
  userId: number
  crp: string
  specialty: string | null
  phone: string | null
  bio: string | null
  user: { id: number; name: string; email: string; status: UserStatus }
}

export type PsychologistsResponse = {
  items: Psychologist[]
  total: number
  page: number
  pageSize: number
}

export type Patient = {
  id: number
  name: string
  email: string | null
  phone: string | null
  birthDate: string | null
  status: 'ATIVO' | 'INATIVO'
  psychologistId: number
  psychologist: {
    id: number
    crp: string
    user: { id: number; name: string; email: string }
  }
}

export type PatientsResponse = { items: Patient[]; total: number; page: number; pageSize: number }

export type DashboardData = {
  users: Record<UserStatus, number>
  activePatients: number
  appointmentsToday: number
  pendingConfirmation: number
}
