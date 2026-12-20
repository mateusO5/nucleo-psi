import { beforeEach, describe, expect, it } from 'vitest'

import { restoreDemoInitialData } from './reset'
import { createDemoSeed } from './seed'
import {
  DEMO_STATE_KEY,
  DEMO_STATE_VERSION,
  loadDemoState,
  saveDemoState,
  updateDemoState,
  type DemoStorage,
} from './store'

function memoryStorage(initial: string | null = null) {
  let value = initial
  let failWrites = false
  const storage: DemoStorage = {
    getItem: (key: string) => key === DEMO_STATE_KEY ? value : null,
    setItem: (key: string, nextValue: string) => {
      if (failWrites) throw new Error('Storage write failed')
      if (key === DEMO_STATE_KEY) value = nextValue
    },
  }
  return {
    storage,
    getValue: () => value,
    setFailWrites: (fail: boolean) => { failWrites = fail },
  }
}

describe('demo state foundation', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('initializes with a complete fictitious state', () => {
    const state = loadDemoState(memoryStorage().storage)

    expect(state.users.length).toBeGreaterThanOrEqual(4)
    expect(state.psychologists.length).toBeGreaterThanOrEqual(3)
    expect(state.patients.length).toBeGreaterThanOrEqual(5)
    expect(state.appointments.length).toBeGreaterThanOrEqual(5)
    expect(state.auditEntries.length).toBeGreaterThan(0)
  })

  it('recovers a state previously saved in localStorage', () => {
    const seed = createDemoSeed(new Date('2026-12-20T12:00:00.000Z'))
    const { storage } = memoryStorage(
      JSON.stringify({ version: DEMO_STATE_VERSION, state: seed }),
    )

    expect(loadDemoState(storage)).toEqual(seed)
  })

  it('persists and recovers using the browser localStorage namespace', () => {
    const seed = createDemoSeed()
    saveDemoState(seed)

    expect(loadDemoState()).toEqual(seed)
    expect(localStorage.getItem(DEMO_STATE_KEY)).not.toBeNull()
  })

  it('persists updates and returns the changed state', () => {
    const { storage, getValue } = memoryStorage()
    const initial = loadDemoState(storage)
    const updated = updateDemoState((current) => ({
      ...current,
      users: current.users.map((user) =>
        user.id === 2 ? { ...user, name: 'Atendente Alterado' } : user,
      ),
    }), storage)

    expect(updated.users.find((user) => user.id === 2)?.name).toBe('Atendente Alterado')
    expect(initial.users.find((user) => user.id === 2)?.name).not.toBe('Atendente Alterado')
    expect(JSON.parse(getValue() ?? '{}')).toMatchObject({
      version: DEMO_STATE_VERSION,
      state: { users: expect.any(Array) },
    })
  })

  it('keeps updates in memory when writes fail and persists them after recovery', () => {
    const { storage, getValue, setFailWrites } = memoryStorage()
    setFailWrites(true)

    const updated = updateDemoState((current) => ({
      ...current,
      users: current.users.map((user) =>
        user.id === 2 ? { ...user, name: 'Atendente em memória' } : user,
      ),
    }), storage)

    expect(updated.users.find((user) => user.id === 2)?.name).toBe('Atendente em memória')
    expect(loadDemoState(storage).users.find((user) => user.id === 2)?.name).toBe('Atendente em memória')
    expect(getValue()).toBeNull()

    setFailWrites(false)
    saveDemoState(updated, storage)

    expect(getValue()).not.toBeNull()
    expect(loadDemoState(storage).users.find((user) => user.id === 2)?.name).toBe('Atendente em memória')
  })

  it('restores the initial data through the reset helper', () => {
    const { storage } = memoryStorage()
    updateDemoState((current) => ({
      ...current,
      patients: current.patients.map((patient, index) =>
        index === 0 ? { ...patient, name: 'Paciente temporário' } : patient,
      ),
    }), storage)

    const restored = restoreDemoInitialData(storage)

    expect(restored.patients.length).toBeGreaterThan(0)
  })

  it('does not store or alter a demo session while resetting demo data', () => {
    const sessionKey = 'nucleopsi-demo:session'
    const sessionValue = JSON.stringify({ userId: 3 })
    localStorage.setItem(sessionKey, sessionValue)

    restoreDemoInitialData()

    expect(localStorage.getItem(sessionKey)).toBe(sessionValue)
  })

  it('recovers corrupted JSON using the initial seed', () => {
    const { storage } = memoryStorage('{invalid-json')

    const recovered = loadDemoState(storage)

    expect(recovered.users.length).toBeGreaterThan(0)
    expect(recovered.appointments.length).toBeGreaterThan(0)
  })

  it('recovers incompatible versions using the initial seed', () => {
    const seed = createDemoSeed()
    const { storage } = memoryStorage(
      JSON.stringify({ version: DEMO_STATE_VERSION + 1, state: seed }),
    )

    const recovered = loadDemoState(storage)

    expect(recovered.users.length).toBeGreaterThan(0)
    expect(recovered.psychologists.length).toBeGreaterThan(0)
    expect(recovered.patients.length).toBeGreaterThan(0)
    expect(recovered.appointments.length).toBeGreaterThan(0)
  })

  it('rejects an invalid state passed directly to saveDemoState', () => {
    const { storage } = memoryStorage()

    expect(() => saveDemoState({ users: [] } as never, storage)).toThrow(
      'Estado DEMO incompatível.',
    )
  })
})
