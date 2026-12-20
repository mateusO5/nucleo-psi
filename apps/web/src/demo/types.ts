import type {
  Appointment,
  AuditEntry,
  ManagedUser,
  Patient,
  Psychologist,
} from '../types'

export type DemoState = {
  users: ManagedUser[]
  psychologists: Psychologist[]
  patients: Patient[]
  appointments: Appointment[]
  auditEntries: AuditEntry[]
}

export type DemoStorageEnvelope = {
  version: number
  state: DemoState
}
