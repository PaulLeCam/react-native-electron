import { randomUUID } from 'node:crypto'
import { app, Notification, type WebContents } from 'electron'

import { channel } from '../../shared/channels.js'
import type {
  NotificationBehaviorRecord,
  NotificationContentInput,
  NotificationEvents,
  NotificationRecord,
  NotificationRequestRecord,
  NotificationResponseRecord,
  NotificationTriggerRequest,
} from '../../types.js'
import type { ModuleContext } from '../attach.js'
import { isAllowedURL, type Origins } from '../origins.js'
import { findWindow } from '../window.js'

const DEFAULT_ACTION_IDENTIFIER = 'expo.modules.notifications.actions.DEFAULT'
// How long main waits for the page's notification handler, as Expo
const HANDLER_TIMEOUT = 3000
// setTimeout() fires immediately past this delay
const MAX_TIMEOUT = 2 ** 31 - 1
const MIN_REPEAT_SECONDS = 60
const MAX_PRESENTED = 100

type Scheduled = { request: NotificationRequestRecord; timer: ReturnType<typeof setTimeout> | null }
type Presented = { record: NotificationRecord; notification: Notification }
type PendingHandler = { resolve(behavior: NotificationBehaviorRecord | null): void }

type WindowNotifications = {
  webContents: WebContents
  origins: Origins
  scheduled: Map<string, Scheduled>
  presented: Map<string, Presented>
  handlers: Map<string, PendingHandler>
  hasHandler: boolean
  lastResponse: NotificationResponseRecord | null
}

// Notifications of each attached webContents: identifiers are unique across them
const states = new Set<WindowNotifications>()

function isOwnedByOther(identifier: string, state: WindowNotifications): boolean {
  for (const other of states) {
    if (other !== state && (other.scheduled.has(identifier) || other.presented.has(identifier))) {
      return true
    }
  }
  return false
}

function send<Event extends keyof NotificationEvents>(
  state: WindowNotifications,
  event: Event,
  ...args: NotificationEvents[Event]
): void {
  if (isAllowedURL(state.webContents.mainFrame.url, state.origins)) {
    state.webContents.send(channel('notifications', event), ...args)
  }
}

function optionalString(value: unknown): string | null | undefined {
  return typeof value === 'string' ? value : value == null ? (value as null | undefined) : undefined
}

function parseContent(value: unknown): NotificationContentInput {
  const content = (value ?? {}) as Record<string, unknown>
  const parsed: NotificationContentInput = {
    title: optionalString(content.title) ?? null,
    subtitle: optionalString(content.subtitle) ?? null,
    body: optionalString(content.body) ?? null,
  }
  if (content.data != null && typeof content.data === 'object') {
    parsed.data = content.data as Record<string, unknown>
  }
  if (content.sound !== undefined) {
    parsed.sound = content.sound
  }
  return parsed
}

function parseTrigger(value: unknown): NotificationTriggerRequest {
  if (value == null) {
    return null
  }
  const trigger = value as Record<string, unknown>
  if (trigger.type === 'timeInterval') {
    const { seconds } = trigger
    if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds <= 0) {
      throw new TypeError('Invalid trigger')
    }
    const repeats = trigger.repeats === true
    // Same lower bound as Expo on iOS
    if (repeats && seconds < MIN_REPEAT_SECONDS) {
      throw new TypeError(`Repeating time intervals must be at least ${MIN_REPEAT_SECONDS} seconds`)
    }
    return { type: 'timeInterval', seconds, repeats }
  }
  if (trigger.type === 'date') {
    const { date } = trigger
    if (typeof date !== 'number' || !Number.isFinite(date)) {
      throw new TypeError('Invalid trigger')
    }
    return { type: 'date', date }
  }
  throw new Error(`ERR_UNAVAILABLE: the "${String(trigger.type)}" trigger is not supported`)
}

function focusWindow(webContents: WebContents): void {
  const window = findWindow(webContents)
  if (window == null) {
    return
  }
  if (window.isMinimized()) {
    window.restore()
  }
  window.show()
  window.focus()
}

function present(state: WindowNotifications, record: NotificationRecord): void {
  if (!Notification.isSupported()) {
    return
  }
  const { identifier, content } = record.request
  state.presented.get(identifier)?.notification.close()
  const notification = new Notification({
    title: content.title ?? '',
    subtitle: content.subtitle ?? undefined,
    body: content.body ?? undefined,
    silent: content.sound === false,
  })
  // Referenced until closed or clicked: a collected notification loses its click event
  const presented = { record, notification }
  const release = () => {
    if (state.presented.get(identifier) === presented) {
      state.presented.delete(identifier)
    }
  }
  notification.on('close', release)
  notification.on('click', () => {
    release()
    focusWindow(state.webContents)
    const response: NotificationResponseRecord = {
      notification: record,
      actionIdentifier: DEFAULT_ACTION_IDENTIFIER,
    }
    state.lastResponse = response
    send(state, 'response', response)
  })
  state.presented.set(identifier, presented)
  // Electron may not emit close for notifications dismissed in the system: bound the list
  if (state.presented.size > MAX_PRESENTED) {
    const [oldest, { notification: dropped }] = state.presented.entries().next().value as [
      string,
      { notification: Notification },
    ]
    dropped.removeAllListeners()
    state.presented.delete(oldest)
  }
  notification.show()
}

function askHandler(
  state: WindowNotifications,
  record: NotificationRecord,
): Promise<NotificationBehaviorRecord | null> {
  return new Promise((resolve) => {
    const requestId = randomUUID()
    const timer = setTimeout(() => {
      state.handlers.delete(requestId)
      send(state, 'handleError', record.request.identifier)
      resolve(null)
    }, HANDLER_TIMEOUT)
    state.handlers.set(requestId, {
      resolve(behavior) {
        clearTimeout(timer)
        state.handlers.delete(requestId)
        resolve(behavior)
      },
    })
    send(state, 'handle', requestId, record)
  })
}

function shouldShow(behavior: NotificationBehaviorRecord | null): boolean {
  return (
    behavior != null &&
    (behavior.shouldShowBanner === true ||
      behavior.shouldShowList === true ||
      behavior.shouldShowAlert === true)
  )
}

async function fire(state: WindowNotifications, request: NotificationRequestRecord): Promise<void> {
  const record: NotificationRecord = { date: Date.now(), request }
  // Expo's foreground rule, the foreground being the focused owning window
  const focused = findWindow(state.webContents)?.isFocused() ?? false
  if (!focused) {
    present(state, record)
  } else if (state.hasHandler) {
    const behavior = await askHandler(state, record)
    if (!states.has(state)) {
      return
    }
    if (shouldShow(behavior)) {
      present(state, record)
    }
  }
  send(state, 'received', record)
}

function cancel(state: WindowNotifications, identifier: string): void {
  const scheduled = state.scheduled.get(identifier)
  if (scheduled?.timer != null) {
    clearTimeout(scheduled.timer)
  }
  state.scheduled.delete(identifier)
}

function arm(state: WindowNotifications, entry: Scheduled, delay: number): void {
  const due = Date.now() + delay
  const tick = () => {
    const remaining = due - Date.now()
    if (remaining > 0) {
      entry.timer = setTimeout(tick, Math.min(remaining, MAX_TIMEOUT))
      return
    }
    entry.timer = null
    const { trigger } = entry.request
    if (trigger?.type === 'timeInterval' && trigger.repeats) {
      arm(state, entry, trigger.seconds * 1000)
    } else {
      state.scheduled.delete(entry.request.identifier)
    }
    void fire(state, entry.request)
  }
  tick()
}

function schedule(state: WindowNotifications, value: unknown): string {
  const input = (value ?? {}) as Record<string, unknown>
  const identifier =
    typeof input.identifier === 'string' && input.identifier !== ''
      ? input.identifier
      : randomUUID()
  const request: NotificationRequestRecord = {
    identifier,
    content: parseContent(input.content),
    trigger: parseTrigger(input.trigger),
  }
  if (isOwnedByOther(identifier, state)) {
    throw new Error(`Notification identifier "${identifier}" is used by another window`)
  }
  cancel(state, identifier)
  const { trigger } = request
  if (trigger == null) {
    void fire(state, request)
    return identifier
  }
  const entry: Scheduled = { request, timer: null }
  state.scheduled.set(identifier, entry)
  arm(
    state,
    entry,
    trigger.type === 'timeInterval' ? trigger.seconds * 1000 : trigger.date - Date.now(),
  )
  return identifier
}

function parseBehavior(value: unknown): NotificationBehaviorRecord | null {
  if (value == null || typeof value !== 'object') {
    return null
  }
  const behavior = value as Record<string, unknown>
  return {
    shouldShowAlert: behavior.shouldShowAlert === true,
    shouldShowBanner: behavior.shouldShowBanner === true,
    shouldShowList: behavior.shouldShowList === true,
  }
}

export function register({ handle, onSync, origins, webContents }: ModuleContext): void {
  const state: WindowNotifications = {
    webContents,
    origins,
    scheduled: new Map(),
    presented: new Map(),
    handlers: new Map(),
    hasHandler: false,
    lastResponse: null,
  }
  states.add(state)

  handle(channel('notifications', 'schedule'), (_event, request) => schedule(state, request))
  handle(channel('notifications', 'cancelScheduled'), (_event, identifier) => {
    cancel(state, String(identifier))
  })
  handle(channel('notifications', 'cancelAllScheduled'), () => {
    for (const identifier of [...state.scheduled.keys()]) {
      cancel(state, identifier)
    }
  })
  handle(channel('notifications', 'getAllScheduled'), () =>
    [...state.scheduled.values()].map((entry) => entry.request),
  )
  handle(channel('notifications', 'getPresented'), () =>
    [...state.presented.values()].map((entry) => entry.record),
  )
  handle(channel('notifications', 'dismiss'), (_event, identifier) => {
    state.presented.get(String(identifier))?.notification.close()
  })
  handle(channel('notifications', 'dismissAll'), () => {
    for (const { notification } of [...state.presented.values()]) {
      notification.close()
    }
  })
  handle(channel('notifications', 'isSupported'), () => Notification.isSupported())
  handle(channel('notifications', 'getBadgeCount'), () => app.getBadgeCount())
  handle(channel('notifications', 'setBadgeCount'), (_event, count) => {
    if (typeof count !== 'number' || !Number.isInteger(count) || count < 0) {
      throw new TypeError('Invalid badge count')
    }
    return app.setBadgeCount(count)
  })
  handle(channel('notifications', 'getLastResponse'), () => state.lastResponse)
  onSync(channel('notifications', 'lastResponse'), () => state.lastResponse)
  handle(channel('notifications', 'clearLastResponse'), () => {
    state.lastResponse = null
  })
  handle(channel('notifications', 'setHasHandler'), (_event, enabled) => {
    state.hasHandler = enabled === true
  })
  handle(channel('notifications', 'handled'), (_event, requestId, behavior) => {
    state.handlers.get(String(requestId))?.resolve(parseBehavior(behavior))
  })

  // The new page sets its own handler
  const resetHandler = () => {
    state.hasHandler = false
  }
  webContents.on('did-navigate', resetHandler)
  webContents.on('render-process-gone', resetHandler)
  webContents.once('destroyed', () => {
    states.delete(state)
    for (const identifier of [...state.scheduled.keys()]) {
      cancel(state, identifier)
    }
    for (const pending of [...state.handlers.values()]) {
      pending.resolve(null)
    }
    // Shown notifications outlive the window: their clicks have nothing left to focus
    for (const { notification } of state.presented.values()) {
      notification.removeAllListeners()
    }
    state.presented.clear()
  })
}
