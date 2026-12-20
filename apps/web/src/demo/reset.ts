import { resetDemoState, type DemoStorage } from './store'

export const DEMO_DATA_RESTORED_EVENT = 'nucleopsi-demo:data-restored'

export function restoreDemoInitialData(storage?: DemoStorage) {
  const state = resetDemoState(storage)
  if (storage === undefined && typeof window !== 'undefined') {
    window.dispatchEvent(new Event(DEMO_DATA_RESTORED_EVENT))
  }
  return state
}
