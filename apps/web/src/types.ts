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

export type AppointmentStatus = 'AGENDADO' | 'CONFIRMADO' | 'CANCELADO' | 'REALIZADO' | 'FALTOU'

export const appointmentStatusLabels: Record<AppointmentStatus, string> = {
  AGENDADO: 'Agendado',
  CONFIRMADO: 'Confirmado',
  CANCELADO: 'Cancelado',
  REALIZADO: 'Realizado',
  FALTOU: 'Faltou',
}

export type Appointment = {
  id: number
  patientId: number
  psychologistId: number
  startsAt: string
  endsAt: string
  status: AppointmentStatus
  notes: string | null
  confirmedById: number | null
  confirmedAt: string | null
  patient: { id: number; name: string; status: 'ATIVO' | 'INATIVO'; psychologistId: number }
  psychologist: {
    id: number
    crp: string
    user: { id: number; name: string; email: string }
  }
}

export type AppointmentsResponse = {
  items: Appointment[]
  total: number
  page: number
  pageSize: number
}

export type AuditEntry = {
  id: number
  userId: number | null
  action: string
  entity: string
  entityId: number | null
  createdAt: string
  user: { name: string; email: string } | null
}

export type AuditResponse = { items: AuditEntry[]; total: number; page: number; pageSize: number }

export type DashboardData = {
  users: Record<UserStatus, number>
  activePatients: number
  appointmentsToday: number
  pendingConfirmation: number
  todayAppointments: Array<{
    id: number
    startsAt: string
    status: AppointmentStatus
    patient: { name: string }
    psychologist: { user: { name: string } }
  }>
  recentActivities: Array<{
    id: number
    description: string
    category: 'user' | 'patient' | 'psychologist' | 'appointment'
    createdAt: string
    user: { name: string } | null
  }>
}

export type AttendantDashboardData = {
  activePatients: number
  activePsychologists: number
  appointmentsToday: number
  pendingConfirmation: number
  todayAppointments: Array<{
    id: number
    startsAt: string
    status: AppointmentStatus
    patient: { name: string }
    psychologist: { user: { name: string } }
  }>
}

export type PsychologistDashboardData = {
  activePatients: number
  appointmentsToday: number
  pendingConfirmation: number
  appointmentsNextSevenDays: number
  todayAppointments: Array<{
    id: number
    startsAt: string
    endsAt: string
    status: AppointmentStatus
    patient: { name: string }
  }>
  pendingAppointments: Array<{
    id: number
    startsAt: string
    endsAt: string
    status: AppointmentStatus
    patient: { name: string }
  }>
  upcomingAppointments: Array<{
    id: number
    startsAt: string
    endsAt: string
    status: AppointmentStatus
    patient: { name: string }
  }>
}

export type Reminder = {
  id: number
  startsAt: string
  endsAt: string
  patient: { name: string }
  psychologist: { user: { name: string } }
}

export type RemindersResponse = { items: Reminder[]; today: number; tomorrow: number; total: number }
