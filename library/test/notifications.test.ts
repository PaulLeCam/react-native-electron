import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

const react = vi.hoisted(() => ({
  state: undefined as unknown,
  effects: [] as Array<() => undefined | (() => void)>,
}))
vi.mock('react', () => ({
  useState: (initial: unknown) => {
    react.state ??= { value: initial }
    const holder = react.state as { value: unknown }
    return [
      holder.value,
      (next: unknown) => {
        holder.value =
          typeof next === 'function' ? (next as (p: unknown) => unknown)(holder.value) : next
      },
    ]
  },
  useLayoutEffect: (effect: () => undefined | (() => void)) => {
    react.effects.push(effect)
  },
}))

type Listener = (...args: Array<unknown>) => void

function createRemote() {
  const listeners = new Map<string, Set<Listener>>()
  return {
    emit(event: string, ...args: Array<unknown>) {
      for (const listener of listeners.get(event) ?? []) {
        listener(...args)
      }
    },
    addListener: vi.fn((event: string, listener: Listener) => {
      const set = listeners.get(event) ?? new Set()
      set.add(listener)
      listeners.set(event, set)
      return () => set.delete(listener)
    }),
    schedule: vi.fn((request: { identifier?: string }) =>
      Promise.resolve(request.identifier ?? 'generated'),
    ),
    cancelScheduled: vi.fn(() => Promise.resolve()),
    cancelAllScheduled: vi.fn(() => Promise.resolve()),
    getAllScheduled: vi.fn(() =>
      Promise.resolve([
        { identifier: 'a', content: { title: 'T', subtitle: null, body: null }, trigger: null },
      ]),
    ),
    getPresented: vi.fn(() => Promise.resolve([])),
    dismiss: vi.fn(() => Promise.resolve()),
    dismissAll: vi.fn(() => Promise.resolve()),
    isSupported: vi.fn(() => Promise.resolve(true)),
    getBadgeCount: vi.fn(() => Promise.resolve(2)),
    setBadgeCount: vi.fn(() => Promise.resolve(true)),
    getLastResponse: vi.fn(() => Promise.resolve(null)),
    getLastResponseSync: vi.fn((): unknown => ({ ok: true, value: null })),
    clearLastResponse: vi.fn(() => Promise.resolve()),
    setHasHandler: vi.fn(() => Promise.resolve()),
    handled: vi.fn(() => Promise.resolve()),
  }
}

let remote = createRemote()

async function load(attached = true) {
  vi.resetModules()
  vi.stubGlobal('window', attached ? { ReactNativeElectron: { notifications: remote } } : {})
  return await import('../src/notifications.js')
}

const record = {
  date: 1000,
  request: {
    identifier: 'a',
    content: { title: 'T', subtitle: null, body: 'B', data: { x: 1 }, sound: false },
    trigger: { type: 'timeInterval', seconds: 5, repeats: false },
  },
}

describe('/notifications', () => {
  beforeEach(() => {
    remote = createRemote()
    react.state = undefined
    react.effects = []
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test("schedules with Expo's request shape", async () => {
    const Notifications = await load()
    await expect(
      Notifications.scheduleNotificationAsync({
        content: { title: 'T' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5 },
      }),
    ).resolves.toBe('generated')
    expect(remote.schedule).toHaveBeenLastCalledWith({
      content: { title: 'T' },
      trigger: { type: 'timeInterval', seconds: 5 },
    })
    const date = new Date(5000)
    await Notifications.scheduleNotificationAsync({
      identifier: 'd',
      content: {},
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
    })
    expect(remote.schedule).toHaveBeenLastCalledWith({
      identifier: 'd',
      content: {},
      trigger: { type: 'date', date: 5000 },
    })
  })

  test('rejects unsupported triggers as unavailable', async () => {
    const Notifications = await load()
    await expect(
      Notifications.scheduleNotificationAsync({
        content: {},
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: 1, minute: 0 },
      }),
    ).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
    await expect(
      Notifications.scheduleNotificationAsync({ content: {}, trigger: { channelId: 'c' } }),
    ).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
    expect(remote.schedule).not.toHaveBeenCalled()
  })

  test("returns Expo's notification shapes", async () => {
    const Notifications = await load()
    const [request] = await Notifications.getAllScheduledNotificationsAsync()
    expect(request).toEqual({
      identifier: 'a',
      content: {
        title: 'T',
        subtitle: null,
        body: null,
        categoryIdentifier: null,
        sound: 'default',
        launchImageName: null,
        badge: null,
        attachments: [],
        threadIdentifier: null,
      },
      trigger: null,
    })
  })

  test('delivers notifications and responses to listeners', async () => {
    const Notifications = await load()
    const received = vi.fn()
    const responses = vi.fn()
    const subscription = Notifications.addNotificationReceivedListener(received)
    Notifications.addNotificationResponseReceivedListener(responses)
    remote.emit('received', record)
    expect(received).toHaveBeenCalledWith(
      expect.objectContaining({
        date: 1000,
        request: expect.objectContaining({
          identifier: 'a',
          content: expect.objectContaining({ title: 'T', data: { x: 1 }, sound: null }),
        }),
      }),
    )
    remote.emit('response', {
      notification: record,
      actionIdentifier: Notifications.DEFAULT_ACTION_IDENTIFIER,
    })
    expect(responses.mock.lastCall?.[0]).toMatchObject({
      actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
      notification: { request: { identifier: 'a' } },
    })
    subscription.remove()
    remote.emit('received', record)
    expect(received).toHaveBeenCalledTimes(1)
  })

  test('calls the handler and reports success', async () => {
    const Notifications = await load()
    const handleSuccess = vi.fn()
    const handleError = vi.fn()
    const behavior = {
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }
    const handleNotification = vi.fn((_notification: unknown) => Promise.resolve(behavior))
    Notifications.setNotificationHandler({ handleNotification, handleSuccess, handleError })
    expect(remote.setHasHandler).toHaveBeenLastCalledWith(true)
    remote.emit('handle', 'r1', record)
    await vi.waitFor(() => expect(remote.handled).toHaveBeenCalledWith('r1', behavior))
    expect(handleNotification.mock.lastCall?.[0]).toMatchObject({ request: { identifier: 'a' } })
    expect(handleSuccess).toHaveBeenCalledWith('a')

    const failure = new Error('nope')
    handleNotification.mockRejectedValueOnce(failure)
    remote.emit('handle', 'r2', record)
    await vi.waitFor(() => expect(remote.handled).toHaveBeenCalledWith('r2', null))
    expect(handleError).toHaveBeenCalledWith('a', failure)

    remote.emit('handleError', 'a')
    const timeout = handleError.mock.lastCall?.[1]
    expect(timeout).toBeInstanceOf(Notifications.NotificationTimeoutError)
    expect(timeout).toMatchObject({ code: 'ERR_NOTIFICATION_TIMEOUT', info: { id: 'a' } })

    Notifications.setNotificationHandler(null)
    expect(remote.setHasHandler).toHaveBeenLastCalledWith(false)
    remote.emit('handle', 'r3', record)
    await vi.waitFor(() => expect(remote.handled).toHaveBeenCalledWith('r3', null))
  })

  test('reads and clears the last response', async () => {
    const response = {
      notification: record,
      actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
    }
    remote.getLastResponseSync.mockReturnValue({ ok: true, value: response })
    remote.getLastResponse.mockResolvedValue(response as never)
    const Notifications = await load()
    expect(Notifications.getLastNotificationResponse()).toMatchObject({
      notification: { request: { identifier: 'a' } },
    })
    await expect(Notifications.getLastNotificationResponseAsync()).resolves.toMatchObject({
      actionIdentifier: 'expo.modules.notifications.actions.DEFAULT',
    })
    const cleared = vi.fn()
    Notifications.addNotificationResponseClearedListener(cleared)
    Notifications.clearLastNotificationResponse()
    expect(remote.clearLastResponse).toHaveBeenCalled()
    expect(cleared).toHaveBeenCalled()
  })

  test('useLastNotificationResponse returns undefined before loading, then the response', async () => {
    const Notifications = await load()
    expect(Notifications.useLastNotificationResponse()).toBeUndefined()
    const cleanup = react.effects[0]?.()
    expect(Notifications.useLastNotificationResponse()).toBeNull()
    remote.emit('response', { notification: record, actionIdentifier: 'x' })
    expect(Notifications.useLastNotificationResponse()).toMatchObject({ actionIdentifier: 'x' })
    cleanup?.()
  })

  test('resolves permissions from support', async () => {
    const Notifications = await load()
    await expect(Notifications.getPermissionsAsync()).resolves.toMatchObject({
      status: 'granted',
      granted: true,
      canAskAgain: false,
      expires: 'never',
    })
    remote.isSupported.mockResolvedValue(false)
    await expect(Notifications.requestPermissionsAsync()).resolves.toMatchObject({
      status: 'denied',
      granted: false,
    })
  })

  test('getNextTriggerDateAsync', async () => {
    vi.useFakeTimers({ now: 10000 })
    const Notifications = await load()
    const { SchedulableTriggerInputTypes: Types } = Notifications
    await expect(
      Notifications.getNextTriggerDateAsync({ type: Types.TIME_INTERVAL, seconds: 5 }),
    ).resolves.toBe(15000)
    await expect(
      Notifications.getNextTriggerDateAsync({ type: Types.DATE, date: new Date(20000) }),
    ).resolves.toBe(20000)
    await expect(
      Notifications.getNextTriggerDateAsync({ type: Types.DAILY, hour: 1, minute: 0 }),
    ).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
    vi.useRealTimers()
  })

  test('badge count', async () => {
    const Notifications = await load()
    await expect(Notifications.getBadgeCountAsync()).resolves.toBe(2)
    await expect(Notifications.setBadgeCountAsync(3)).resolves.toBe(true)
    expect(remote.setBadgeCount).toHaveBeenCalledWith(3)
  })

  test('unsupported functions are unavailable', async () => {
    const Notifications = await load()
    const rejecting = [
      () => Notifications.getDevicePushTokenAsync(),
      () => Notifications.getExpoPushTokenAsync(),
      () => Notifications.unregisterForNotificationsAsync(),
      () => Notifications.subscribeToTopicAsync('t'),
      () => Notifications.unsubscribeFromTopicAsync('t'),
      () => Notifications.setAutoServerRegistrationEnabledAsync(true),
      () => Notifications.registerTaskAsync('task'),
      () => Notifications.unregisterTaskAsync('task'),
      () => Notifications.getNotificationCategoriesAsync(),
      () => Notifications.setNotificationCategoryAsync('c', []),
      () => Notifications.deleteNotificationCategoryAsync('c'),
    ]
    for (const call of rejecting) {
      await expect(call()).rejects.toMatchObject({ code: 'ERR_UNAVAILABLE' })
    }
  })

  test("Android-only functions return Expo's values on other platforms", async () => {
    const Notifications = await load()
    await expect(Notifications.getNotificationChannelsAsync()).resolves.toEqual([])
    await expect(Notifications.getNotificationChannelAsync('c')).resolves.toBeNull()
    await expect(
      Notifications.setNotificationChannelAsync('c', { name: 'C', importance: 1 }),
    ).resolves.toBeNull()
    await expect(Notifications.getNotificationChannelGroupsAsync()).resolves.toEqual([])
    await expect(Notifications.getExactAlarmPermissionsAsync()).resolves.toMatchObject({
      status: 'granted',
    })
    expect(Notifications.addPushTokenListener(() => {})).toHaveProperty('remove')
    expect(Notifications.addNotificationsDroppedListener(() => {})).toHaveProperty('remove')
  })

  test('functions reject ERR_UNAVAILABLE when not attached', async () => {
    const Notifications = await load(false)
    const unavailable = { code: 'ERR_UNAVAILABLE' }
    await expect(
      Notifications.scheduleNotificationAsync({ content: {}, trigger: null }),
    ).rejects.toMatchObject(unavailable)
    await expect(Notifications.getAllScheduledNotificationsAsync()).rejects.toMatchObject(
      unavailable,
    )
    await expect(Notifications.getPermissionsAsync()).rejects.toMatchObject(unavailable)
    expect(Notifications.getLastNotificationResponse()).toBeNull()
  })
})
