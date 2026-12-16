import { EventEmitter } from 'node:events'
import type { WebContents } from 'electron'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  windows: new Map<unknown, unknown>(),
  notifications: [] as Array<{
    options: Record<string, unknown>
    show: ReturnType<typeof import('vitest').vi.fn>
    close: ReturnType<typeof import('vitest').vi.fn>
    emit(event: string): boolean
    listenerCount(event: string): number
  }>,
  supported: true,
  badge: 0,
}))

vi.mock('electron', async () => {
  const { EventEmitter } = await import('node:events')
  const { vi } = await import('vitest')
  class Notification extends EventEmitter {
    static isSupported = () => mocks.supported
    options: Record<string, unknown>
    show = vi.fn()
    close = vi.fn(() => {
      this.emit('close')
    })
    constructor(options: Record<string, unknown>) {
      super()
      this.options = options
      mocks.notifications.push(this)
    }
  }
  return {
    Notification,
    app: {
      getBadgeCount: () => mocks.badge,
      setBadgeCount: (count: number) => {
        mocks.badge = count
        return true
      },
    },
  }
})
vi.mock('../../src/main/window.js', () => ({
  findWindow: (webContents: unknown) => mocks.windows.get(webContents) ?? null,
}))

const { createAttach } = await import('../../src/main/attach.js')
const { register } = await import('../../src/main/modules/notifications.js')
const { createFakeWebContents, createFrame } = await import('../helpers/electron.js')
const { createRegistry } = await import('../helpers/registry.js')

const attach = createAttach(createRegistry({ notifications: register }))
const frame = createFrame('file:///app/index.html')
const DAY = 24 * 60 * 60 * 1000

function createWindow(focused = false) {
  const calls: Array<string> = []
  return Object.assign(new EventEmitter(), {
    calls,
    focused,
    minimized: false,
    isFocused() {
      return this.focused
    },
    isMinimized() {
      return this.minimized
    },
    restore: vi.fn(() => calls.push('restore')),
    show: vi.fn(() => calls.push('show')),
    focus: vi.fn(() => calls.push('focus')),
  })
}

const attached: Array<ReturnType<typeof createFakeWebContents>> = []

function setup(options: { focused?: boolean; url?: string } = {}) {
  const window = createWindow(options.focused)
  const fake = createFakeWebContents(options.url)
  attached.push(fake)
  mocks.windows.set(fake, window)
  attach(fake as unknown as WebContents, { origins: ['file://'], modules: { notifications: true } })
  const call = (method: string, ...args: Array<unknown>) =>
    fake.invoke(`rne:notifications:${method}`, frame, ...args)
  const sent = (name: string) =>
    fake.sent.filter(([channel]) => channel === `rne:notifications:${name}`).map(([, ...a]) => a)
  return { fake, window, call, sent }
}

function request(identifier: string, trigger: unknown = null, content: object = {}) {
  return { identifier, content: { title: 'Title', body: 'Body', ...content }, trigger }
}

describe('notifications module', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mocks.notifications = []
    mocks.supported = true
  })
  afterEach(() => {
    for (const fake of attached.splice(0)) {
      fake.emit('destroyed')
    }
    vi.useRealTimers()
  })

  test('shows an immediate notification when the window is not focused', async () => {
    const { call, sent } = setup()
    await expect(call('schedule', request('a', null, { subtitle: 'Sub' }))).resolves.toBe('a')
    expect(mocks.notifications[0]?.options).toEqual({
      title: 'Title',
      subtitle: 'Sub',
      body: 'Body',
      silent: false,
    })
    expect(mocks.notifications[0]?.show).toHaveBeenCalled()
    expect(sent('received')[0]?.[0]).toMatchObject({ request: { identifier: 'a' } })
  })

  test('generates an identifier when missing', async () => {
    const { call } = setup()
    await expect(call('schedule', { content: {}, trigger: null })).resolves.toMatch(
      /^[0-9a-f-]{36}$/,
    )
  })

  test('silences notifications with sound false', async () => {
    const { call } = setup()
    await call('schedule', request('a', null, { sound: false }))
    expect(mocks.notifications[0]?.options.silent).toBe(true)
  })

  test('fires time interval and repeating triggers', async () => {
    const { call } = setup()
    await call('schedule', request('once', { type: 'timeInterval', seconds: 5 }))
    await call('schedule', request('repeat', { type: 'timeInterval', seconds: 60, repeats: true }))
    await vi.advanceTimersByTimeAsync(4999)
    expect(mocks.notifications).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(1)
    expect(mocks.notifications).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(55_000)
    expect(mocks.notifications).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(mocks.notifications).toHaveLength(3)
    const scheduled = (await call('getAllScheduled')) as Array<{ identifier: string }>
    expect(scheduled.map((r) => r.identifier)).toEqual(['repeat'])
  })

  test('rejects repeating intervals under 60 seconds', async () => {
    const { call } = setup()
    await expect(
      call('schedule', request('a', { type: 'timeInterval', seconds: 59, repeats: true })),
    ).rejects.toThrow('Repeating time intervals must be at least 60 seconds')
  })

  test('keeps at most 100 shown notifications', async () => {
    const { call } = setup()
    for (let index = 0; index <= 100; index++) {
      await call('schedule', request(`n${index}`))
    }
    expect(await call('getPresented')).toHaveLength(100)
    expect(mocks.notifications[0]?.listenerCount('click')).toBe(0)
  })

  test('waits past the setTimeout limit', async () => {
    const { call } = setup()
    await call('schedule', request('later', { type: 'date', date: Date.now() + 30 * DAY }))
    await vi.advanceTimersByTimeAsync(25 * DAY)
    expect(mocks.notifications).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(5 * DAY)
    expect(mocks.notifications).toHaveLength(1)
  })

  test('fires past dates immediately', async () => {
    const { call } = setup()
    await call('schedule', request('past', { type: 'date', date: Date.now() - 1000 }))
    expect(mocks.notifications).toHaveLength(1)
  })

  test('rejects invalid triggers', async () => {
    const { call } = setup()
    await expect(
      call('schedule', request('a', { type: 'timeInterval', seconds: 0 })),
    ).rejects.toThrow('Invalid trigger')
    await expect(
      call('schedule', request('a', { type: 'timeInterval', seconds: Number.NaN })),
    ).rejects.toThrow('Invalid trigger')
    await expect(call('schedule', request('a', { type: 'date', date: 'soon' }))).rejects.toThrow(
      'Invalid trigger',
    )
    await expect(
      call('schedule', request('a', { type: 'daily', hour: 1, minute: 0 })),
    ).rejects.toThrow('ERR_UNAVAILABLE: the "daily" trigger is not supported')
  })

  test('owns identifiers per window', async () => {
    const a = setup()
    const b = setup()
    const trigger = { type: 'timeInterval', seconds: 10 }
    await a.call('schedule', request('x', trigger))
    await expect(b.call('schedule', request('x', trigger))).rejects.toThrow(
      'Notification identifier "x" is used by another window',
    )
    await a.call('schedule', request('x', { type: 'timeInterval', seconds: 20 }))
    await vi.advanceTimersByTimeAsync(10000)
    expect(mocks.notifications).toHaveLength(0)
    expect(await a.call('getAllScheduled')).toHaveLength(1)
  })

  test("lists and cancels only the caller's notifications", async () => {
    const a = setup()
    const b = setup()
    const trigger = { type: 'timeInterval', seconds: 10 }
    await a.call('schedule', request('a1', trigger))
    await a.call('schedule', request('a2', trigger))
    await b.call('schedule', request('b1', trigger))
    await a.call('schedule', request('a-now'))
    await b.call('schedule', request('b-now'))
    expect(await a.call('getAllScheduled')).toHaveLength(2)
    const presented = (await a.call('getPresented')) as Array<{ request: { identifier: string } }>
    expect(presented.map((n) => n.request.identifier)).toEqual(['a-now'])
    await a.call('cancelScheduled', 'b1')
    await a.call('cancelScheduled', 'a1')
    expect(await a.call('getAllScheduled')).toHaveLength(1)
    await a.call('cancelAllScheduled')
    expect(await a.call('getAllScheduled')).toHaveLength(0)
    expect(await b.call('getAllScheduled')).toHaveLength(1)
    await a.call('dismissAll')
    expect(mocks.notifications[0]?.close).toHaveBeenCalled()
    expect(mocks.notifications[1]?.close).not.toHaveBeenCalled()
    expect(await a.call('getPresented')).toHaveLength(0)
    await b.call('dismiss', 'b-now')
    expect(mocks.notifications[1]?.close).toHaveBeenCalled()
  })

  test('cancels pending notifications when the window is destroyed', async () => {
    const { call, fake } = setup()
    await call('schedule', request('a', { type: 'timeInterval', seconds: 5 }))
    fake.emit('destroyed')
    await vi.advanceTimersByTimeAsync(5000)
    expect(mocks.notifications).toHaveLength(0)
  })

  test('keeps shown notifications until closed', async () => {
    const { call } = setup()
    await call('schedule', request('a'))
    expect(await call('getPresented')).toHaveLength(1)
    mocks.notifications[0]?.emit('close')
    expect(await call('getPresented')).toHaveLength(0)
  })

  test('ignores clicks after the window is destroyed', async () => {
    const { call, fake, window } = setup()
    await call('schedule', request('a'))
    fake.emit('destroyed')
    Object.defineProperty(fake, 'mainFrame', {
      get() {
        throw new Error('Object has been destroyed')
      },
    })
    expect(() => mocks.notifications[0]?.emit('click')).not.toThrow()
    expect(window.show).not.toHaveBeenCalled()
  })

  test("drops a focused window's notification without a handler", async () => {
    const { call, sent } = setup({ focused: true })
    await call('schedule', request('a'))
    expect(mocks.notifications).toHaveLength(0)
    expect(sent('received')).toHaveLength(1)
  })

  test('asks the handler when focused', async () => {
    const { call, sent } = setup({ focused: true })
    await call('setHasHandler', true)
    await call('schedule', request('shown'))
    const [requestId, record] = sent('handle')[0] ?? []
    expect(record).toMatchObject({ request: { identifier: 'shown' } })
    await call('handled', requestId, { shouldShowBanner: true, shouldShowList: false })
    expect(mocks.notifications).toHaveLength(1)
    await call('schedule', request('hidden'))
    const [hiddenId] = sent('handle')[1] ?? []
    await call('handled', hiddenId, { shouldShowBanner: false, shouldShowList: false })
    expect(mocks.notifications).toHaveLength(1)
    expect(sent('received')).toHaveLength(2)
  })

  test('accepts the deprecated shouldShowAlert', async () => {
    const { call, sent } = setup({ focused: true })
    await call('setHasHandler', true)
    await call('schedule', request('a'))
    await call('handled', sent('handle')[0]?.[0], { shouldShowAlert: true })
    expect(mocks.notifications).toHaveLength(1)
  })

  test('times out after 3 seconds', async () => {
    const { call, sent } = setup({ focused: true })
    await call('setHasHandler', true)
    await call('schedule', request('a'))
    await vi.advanceTimersByTimeAsync(3000)
    expect(mocks.notifications).toHaveLength(0)
    expect(sent('handleError')).toEqual([['a']])
    await call('handled', sent('handle')[0]?.[0], { shouldShowBanner: true })
    expect(mocks.notifications).toHaveLength(0)
  })

  test('drops the notification when the window is destroyed during the handler call', async () => {
    const { call, fake, sent } = setup({ focused: true })
    await call('setHasHandler', true)
    await call('schedule', request('a'))
    fake.emit('destroyed')
    await vi.advanceTimersByTimeAsync(3000)
    expect(sent('handleError')).toHaveLength(0)
    expect(vi.getTimerCount()).toBe(0)
    expect(mocks.notifications).toHaveLength(0)
  })

  test('resets the handler flag on navigation', async () => {
    const { call, fake, sent } = setup({ focused: true })
    await call('setHasHandler', true)
    fake.emit('did-navigate')
    await call('schedule', request('a'))
    expect(sent('handle')).toHaveLength(0)
  })

  test('resets the handler flag when the page crashes', async () => {
    const { call, fake, sent } = setup({ focused: true })
    await call('setHasHandler', true)
    fake.emit('render-process-gone')
    await call('schedule', request('a'))
    expect(sent('handle')).toHaveLength(0)
  })

  test('restores and focuses the window on click before sending the response', async () => {
    const { call, fake, window, sent } = setup()
    window.minimized = true
    const send = fake.send.bind(fake)
    fake.send = (channel: string, ...args: Array<unknown>) => {
      window.calls.push(channel)
      send(channel, ...args)
    }
    await call('schedule', request('a', null, { data: { id: 1 } }))
    mocks.notifications[0]?.emit('click')
    expect(window.calls).toEqual([
      'rne:notifications:received',
      'restore',
      'show',
      'focus',
      'rne:notifications:response',
    ])
    const response = {
      notification: expect.objectContaining({
        request: expect.objectContaining({ identifier: 'a' }),
      }),
      actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
    }
    expect(sent('response')[0]?.[0]).toEqual(response)
    expect(await call('getPresented')).toHaveLength(0)
    expect(await call('getLastResponse')).toEqual(response)
    expect(fake.sendSync('rne:notifications:lastResponse', frame)).toEqual({
      ok: true,
      value: response,
    })
    await call('clearLastResponse')
    expect(await call('getLastResponse')).toBeNull()
  })

  test('reports support and badge count', async () => {
    const { call } = setup()
    await expect(call('isSupported')).resolves.toBe(true)
    await expect(call('setBadgeCount', 3)).resolves.toBe(true)
    await expect(call('getBadgeCount')).resolves.toBe(3)
    await expect(call('setBadgeCount', -1)).rejects.toThrow('Invalid badge count')
  })

  test('does not push to a non-allowed origin', async () => {
    const { call, fake, sent } = setup()
    fake.mainFrame = createFrame('https://evil.example')
    await call('schedule', request('a'))
    expect(sent('received')).toHaveLength(0)
  })
})
