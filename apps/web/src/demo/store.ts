import { createDemoSeed } from './seed'
import type { DemoState, DemoStorageEnvelope } from './types'

export const DEMO_STATE_KEY = 'nucleopsi-demo:state'
export const DEMO_STATE_VERSION = 1
export const DEMO_STORAGE_STATUS_EVENT = 'nucleopsi-demo:storage-status'

export type DemoStorage = Pick<Storage, 'getItem' | 'setItem'>
export type DemoStorageStatusDetail = { writeFailed: boolean }

const inMemoryStates = new WeakMap<DemoStorage, DemoState>()
const failedWrites = new WeakMap<DemoStorage, boolean>()

function browserStorage(): DemoStorage {
  if (typeof window === 'undefined') {
    throw new Error('localStorage indisponível neste ambiente.')
  }
  return window.localStorage
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isOneOf(value: unknown, values: readonly string[]) {
  return typeof value === 'string' && values.includes(value)
}

function isBrowserStorage(storage: DemoStorage) {
  if (typeof window === 'undefined') return false
  try {
    return storage === window.localStorage
  } catch {
    return false
  }
}

function setWriteFailure(storage: DemoStorage, writeFailed: boolean) {
  const previous = failedWrites.get(storage) ?? false
  failedWrites.set(storage, writeFailed)
  if (previous === writeFailed || !isBrowserStorage(storage)) return

  window.dispatchEvent(new CustomEvent<DemoStorageStatusDetail>(DEMO_STORAGE_STATUS_EVENT, {
    detail: { writeFailed },
  }))
}

export function hasDemoStorageWriteFailure() {
  if (typeof window === 'undefined') return false
  try {
    return failedWrites.get(window.localStorage) ?? false
  } catch {
    return false
  }
}

function isDemoState(value: unknown): value is DemoState {
  if (!isRecord(value)) return false
  if (!Array.isArray(value.users) || !Array.isArray(value.psychologists)) return false
  if (!Array.isArray(value.patients) || !Array.isArray(value.appointments)) return false
  if (!Array.isArray(value.auditEntries)) return false

  if (!value.users.every((item) =>
    isRecord(item) &&
    isNumber(item.id) &&
    isString(item.name) &&
    isString(item.email) &&
    isOneOf(item.role, ['ADMIN', 'PSICOLOGO', 'ATENDENTE']) &&
    isOneOf(item.status, ['ATIVO', 'INATIVO', 'BLOQUEADO']),
  )) return false

  if (!value.psychologists.every((item) =>
    isRecord(item) &&
    isNumber(item.id) &&
    isNumber(item.userId) &&
    isString(item.crp) &&
    isRecord(item.user) &&
    isNumber(item.user.id) &&
    isString(item.user.name) &&
    isString(item.user.email) &&
    isOneOf(item.user.status, ['ATIVO', 'INATIVO', 'BLOQUEADO']),
  )) return false

  if (!value.patients.every((item) =>
    isRecord(item) &&
    isNumber(item.id) &&
    isString(item.name) &&
    isNumber(item.psychologistId) &&
    isOneOf(item.status, ['ATIVO', 'INATIVO']) &&
    isRecord(item.psychologist) &&
    isNumber(item.psychologist.id) &&
    isString(item.psychologist.crp) &&
    isRecord(item.psychologist.user) &&
    isNumber(item.psychologist.user.id) &&
    isString(item.psychologist.user.name) &&
    isString(item.psychologist.user.email),
  )) return false

  if (!value.appointments.every((item) =>
    isRecord(item) &&
    isNumber(item.id) &&
    isNumber(item.patientId) &&
    isNumber(item.psychologistId) &&
    isString(item.startsAt) &&
    isString(item.endsAt) &&
    isOneOf(item.status, ['AGENDADO', 'CONFIRMADO', 'CANCELADO', 'REALIZADO', 'FALTOU']) &&
    isRecord(item.patient) &&
    isNumber(item.patient.id) &&
    isString(item.patient.name) &&
    isNumber(item.patient.psychologistId) &&
    isOneOf(item.patient.status, ['ATIVO', 'INATIVO']) &&
    isRecord(item.psychologist) &&
    isNumber(item.psychologist.id) &&
    isString(item.psychologist.crp) &&
    isRecord(item.psychologist.user) &&
    isNumber(item.psychologist.user.id) &&
    isString(item.psychologist.user.name) &&
    isString(item.psychologist.user.email),
  )) return false

  if (!value.auditEntries.every((item) =>
    isRecord(item) &&
    isNumber(item.id) &&
    isString(item.action) &&
    isString(item.entity) &&
    isString(item.createdAt),
  )) return false

  const users = value.users as Array<Record<string, unknown>>
  const psychologists = value.psychologists as Array<Record<string, unknown>>
  const patients = value.patients as Array<Record<string, unknown>>
  const appointments = value.appointments as Array<Record<string, unknown>>

  const uniqueIds = (items: Array<Record<string, unknown>>) =>
    new Set(items.map((item) => item.id)).size === items.length
  if (!uniqueIds(users) || !uniqueIds(psychologists) || !uniqueIds(patients) || !uniqueIds(appointments)) return false

  const psychologistsById = new Map(psychologists.map((item) => [item.id, item]))
  const patientsById = new Map(patients.map((item) => [item.id, item]))

  if (!psychologists.every((item) => {
    const nestedUser = item.user as Record<string, unknown>
    return nestedUser.id === item.userId &&
      users.some((user) => user.id === item.userId && user.role === 'PSICOLOGO')
  })) return false

  if (!patients.every((item) => {
    const nestedPsychologist = item.psychologist as Record<string, unknown>
    const psychologist = psychologistsById.get(item.psychologistId)
    return psychologist !== undefined &&
      nestedPsychologist.id === item.psychologistId &&
      nestedPsychologist.crp === psychologist.crp
  })) return false

  if (!appointments.every((item) => {
    const patient = patientsById.get(item.patientId)
    const nestedPatient = item.patient as Record<string, unknown>
    const nestedPsychologist = item.psychologist as Record<string, unknown>
    const psychologist = psychologistsById.get(item.psychologistId)
    return patient !== undefined &&
      psychologist !== undefined &&
      nestedPatient.id === item.patientId &&
      nestedPatient.psychologistId === item.psychologistId &&
      nestedPsychologist.id === item.psychologistId &&
      nestedPsychologist.crp === psychologist.crp
  })) return false

  return true
}

function persist(state: DemoState, storage: DemoStorage) {
  const envelope: DemoStorageEnvelope = { version: DEMO_STATE_VERSION, state }
  inMemoryStates.set(storage, state)
  try {
    storage.setItem(DEMO_STATE_KEY, JSON.stringify(envelope))
    setWriteFailure(storage, false)
  } catch {
    setWriteFailure(storage, true)
  }
  return state
}

export function loadDemoState(storage?: DemoStorage): DemoState {
  const resolvedStorage = storage ?? browserStorage()
  if (failedWrites.get(resolvedStorage)) {
    return inMemoryStates.get(resolvedStorage) ?? persist(createDemoSeed(), resolvedStorage)
  }

  let envelope: unknown

  try {
    const raw = resolvedStorage.getItem(DEMO_STATE_KEY)
    if (raw === null) return persist(createDemoSeed(), resolvedStorage)
    envelope = JSON.parse(raw)
  } catch {
    return persist(inMemoryStates.get(resolvedStorage) ?? createDemoSeed(), resolvedStorage)
  }

  if (
    !isRecord(envelope) ||
    envelope.version !== DEMO_STATE_VERSION ||
    !isDemoState(envelope.state)
  ) {
    return persist(createDemoSeed(), resolvedStorage)
  }

  inMemoryStates.set(resolvedStorage, envelope.state)
  return envelope.state
}

export function saveDemoState(state: DemoState, storage?: DemoStorage): DemoState {
  const resolvedStorage = storage ?? browserStorage()
  if (!isDemoState(state)) {
    throw new Error('Estado DEMO incompatível.')
  }
  return persist(state, resolvedStorage)
}

export function updateDemoState(
  updater: (current: DemoState) => DemoState,
  storage?: DemoStorage,
): DemoState {
  const resolvedStorage = storage ?? browserStorage()
  const current = loadDemoState(resolvedStorage)
  return saveDemoState(updater(current), resolvedStorage)
}

export function resetDemoState(storage?: DemoStorage): DemoState {
  const resolvedStorage = storage ?? browserStorage()
  return persist(createDemoSeed(), resolvedStorage)
}
