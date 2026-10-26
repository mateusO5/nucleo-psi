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

export type DashboardData = {
  users: Record<UserStatus, number>
  activePatients: number
  appointmentsToday: number
  pendingConfirmation: number
}
