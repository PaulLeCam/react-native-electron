import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

type State = 'active' | 'background' | 'inactive'

const webAppState = vi.hoisted(() => {
  const handlers = new Set<(state: string) => void>()
  return {
    handlers,
    currentState: 'active',
    isAvailable: true,
    addEventListener: vi.fn((_type: string, handler: (state: string) => void) => {
      handlers.add(handler)
      return { remove: () => handlers.delete(handler) }
    }),
    emit(state: string) {
      this.currentState = state
      for (const handler of handlers) handler(state)
    },
  }
})
vi.mock('react-native-web', () => ({ AppState: webAppState }))

let pushState: ((state: State) => void) | null = null
const remote = {
  getState: vi.fn<() => Promise<State>>(),
  addChangeListener: vi.fn((listener: (state: State) => void) => {
    pushState = listener
    return () => {
      pushState = null
    }
  }),
}

async function load() {
  vi.resetModules()
  vi.stubGlobal('window', { ReactNativeElectron: { appState: remote } })
  const { AppState } = await import('../src/apis/AppState.js')
  return AppState
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('AppState', () => {
  beforeEach(() => {
    pushState = null
    webAppState.handlers.clear()
    webAppState.currentState = 'active'
    remote.getState.mockReset()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('delegates to RNW when not attached', async () => {
    remote.getState.mockRejectedValue(new Error('No handler registered for rne:appState:getState'))
    const AppState = await load()
    const handler = vi.fn()
    AppState.addEventListener('change', handler)
    await flush()
    webAppState.emit('background')
    expect(AppState.currentState).toBe('background')
    expect(handler).toHaveBeenCalledWith('background')
  })

  test('switches to main state when attached', async () => {
    remote.getState.mockResolvedValue('inactive')
    const AppState = await load()
    await flush()
    expect(AppState.currentState).toBe('inactive')
    const handler = vi.fn()
    AppState.addEventListener('change', handler)
    pushState?.('active')
    expect(AppState.currentState).toBe('active')
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith('active')
    webAppState.emit('background')
    expect(handler).toHaveBeenCalledTimes(1)
  })

  test('keeps handlers added before the initial state resolves', async () => {
    let resolve: (state: State) => void = () => {}
    remote.getState.mockReturnValue(new Promise((r) => (resolve = r)))
    const AppState = await load()
    const handler = vi.fn()
    AppState.addEventListener('change', handler)
    resolve('active')
    await flush()
    pushState?.('inactive')
    expect(handler).toHaveBeenCalledWith('inactive')
  })

  test('notifies handlers when the initial state differs from RNW', async () => {
    let resolve: (state: State) => void = () => {}
    remote.getState.mockReturnValue(new Promise((r) => (resolve = r)))
    const AppState = await load()
    const handler = vi.fn()
    AppState.addEventListener('change', handler)
    resolve('inactive')
    await flush()
    expect(handler).toHaveBeenCalledWith('inactive')
  })

  test('removes handlers', async () => {
    remote.getState.mockResolvedValue('active')
    const AppState = await load()
    await flush()
    const handler = vi.fn()
    AppState.addEventListener('change', handler).remove()
    pushState?.('inactive')
    expect(handler).not.toHaveBeenCalled()
  })

  test('subscribes to window focus and blur events', async () => {
    vi.resetModules()
    const target = new EventTarget()
    vi.stubGlobal('window', Object.assign(target, { ReactNativeElectron: { appState: remote } }))
    remote.getState.mockResolvedValue('active')
    const { AppState } = await import('../src/apis/AppState.js')
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const focus = AppState.addEventListener('focus', onFocus)
    AppState.addEventListener('blur', onBlur)
    target.dispatchEvent(new Event('focus'))
    target.dispatchEvent(new Event('blur'))
    focus.remove()
    target.dispatchEvent(new Event('focus'))
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onBlur).toHaveBeenCalledTimes(1)
    expect(webAppState.addEventListener).not.toHaveBeenCalledWith('focus', expect.anything())
  })
})
