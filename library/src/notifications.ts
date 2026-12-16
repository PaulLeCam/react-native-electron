import { useLayoutEffect, useState } from 'react'

import { callRemote } from './renderer/remote.js'
import { callRemoteSync } from './renderer/remoteSync.js'
import { UnavailabilityError } from './shared/errors.js'
import { type PermissionResponse, PermissionStatus } from './shared/permissions.js'
import type {
  NotificationBehaviorRecord,
  NotificationRecord,
  NotificationRequestRecord,
  NotificationResponseRecord,
  ReactNativeElectron,
} from './types.js'

export type { PermissionExpiration, PermissionResponse } from './shared/permissions.js'
export { PermissionStatus }

// Expo's enums, with the same names and values

export const SchedulableTriggerInputTypes = {
  CALENDAR: 'calendar',
  DAILY: 'daily',
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  YEARLY: 'yearly',
  DATE: 'date',
  TIME_INTERVAL: 'timeInterval',
} as const
export type SchedulableTriggerInputTypes =
  (typeof SchedulableTriggerInputTypes)[keyof typeof SchedulableTriggerInputTypes]

export const AndroidNotificationPriority = {
  MIN: 'min',
  LOW: 'low',
  DEFAULT: 'default',
  HIGH: 'high',
  MAX: 'max',
} as const
export type AndroidNotificationPriority =
  (typeof AndroidNotificationPriority)[keyof typeof AndroidNotificationPriority]

export const IosAlertStyle = { NONE: 0, BANNER: 1, ALERT: 2 } as const
export type IosAlertStyle = (typeof IosAlertStyle)[keyof typeof IosAlertStyle]

export const IosAllowsPreviews = { NEVER: 0, ALWAYS: 1, WHEN_AUTHENTICATED: 2 } as const
export type IosAllowsPreviews = (typeof IosAllowsPreviews)[keyof typeof IosAllowsPreviews]

export const IosAuthorizationStatus = {
  NOT_DETERMINED: 0,
  DENIED: 1,
  AUTHORIZED: 2,
  PROVISIONAL: 3,
  EPHEMERAL: 4,
} as const
export type IosAuthorizationStatus =
  (typeof IosAuthorizationStatus)[keyof typeof IosAuthorizationStatus]

export const AndroidNotificationVisibility = {
  UNKNOWN: 0,
  PUBLIC: 1,
  PRIVATE: 2,
  SECRET: 3,
} as const
export type AndroidNotificationVisibility =
  (typeof AndroidNotificationVisibility)[keyof typeof AndroidNotificationVisibility]

export const AndroidAudioContentType = {
  UNKNOWN: 0,
  SPEECH: 1,
  MUSIC: 2,
  MOVIE: 3,
  SONIFICATION: 4,
} as const
export type AndroidAudioContentType =
  (typeof AndroidAudioContentType)[keyof typeof AndroidAudioContentType]

export const AndroidImportance = {
  UNKNOWN: 0,
  UNSPECIFIED: 1,
  NONE: 2,
  MIN: 3,
  LOW: 4,
  DEFAULT: 5,
  HIGH: 6,
  MAX: 7,
} as const
export type AndroidImportance = (typeof AndroidImportance)[keyof typeof AndroidImportance]

export const AndroidAudioUsage = {
  UNKNOWN: 0,
  MEDIA: 1,
  VOICE_COMMUNICATION: 2,
  VOICE_COMMUNICATION_SIGNALLING: 3,
  ALARM: 4,
  NOTIFICATION: 5,
  NOTIFICATION_RINGTONE: 6,
  NOTIFICATION_COMMUNICATION_REQUEST: 7,
  NOTIFICATION_COMMUNICATION_INSTANT: 8,
  NOTIFICATION_COMMUNICATION_DELAYED: 9,
  NOTIFICATION_EVENT: 10,
  ASSISTANCE_ACCESSIBILITY: 11,
  ASSISTANCE_NAVIGATION_GUIDANCE: 12,
  ASSISTANCE_SONIFICATION: 13,
  GAME: 14,
} as const
export type AndroidAudioUsage = (typeof AndroidAudioUsage)[keyof typeof AndroidAudioUsage]

export const BackgroundNotificationTaskResult = { NewData: 0, NoData: 1, Failed: 2 } as const
export type BackgroundNotificationTaskResult =
  (typeof BackgroundNotificationTaskResult)[keyof typeof BackgroundNotificationTaskResult]

export const DEFAULT_ACTION_IDENTIFIER = 'expo.modules.notifications.actions.DEFAULT'

// Expo's types, the subset this module supports

export type EventSubscription = { remove(): void }
export type Subscription = EventSubscription

export type NotificationContentInput = {
  title?: string | null
  subtitle?: string | null
  body?: string | null
  data?: Record<string, unknown>
  /** `false` shows the notification silently, other values play the default sound */
  sound?: boolean | string
  /** Ignored */
  badge?: number
  /** Ignored */
  launchImageName?: string
  /** Ignored */
  vibrate?: Array<number>
  /** Ignored */
  priority?: string
  /** Ignored */
  color?: string
  /** Ignored */
  autoDismiss?: boolean
  /** Ignored */
  categoryIdentifier?: string
  /** Ignored */
  threadIdentifier?: string
  /** Ignored */
  sticky?: boolean
  /** Ignored */
  attachments?: Array<unknown>
  /** Ignored */
  interruptionLevel?: 'passive' | 'active' | 'timeSensitive' | 'critical'
}

export type TimeIntervalTriggerInput = {
  type: typeof SchedulableTriggerInputTypes.TIME_INTERVAL
  channelId?: string
  repeats?: boolean
  seconds: number
}

export type DateTriggerInput = {
  type: typeof SchedulableTriggerInputTypes.DATE
  date: Date | number
  channelId?: string
}

/** Unsupported triggers: scheduling them rejects with `ERR_UNAVAILABLE` */
export type UnsupportedTriggerInput =
  | {
      type:
        | typeof SchedulableTriggerInputTypes.CALENDAR
        | typeof SchedulableTriggerInputTypes.DAILY
        | typeof SchedulableTriggerInputTypes.WEEKLY
        | typeof SchedulableTriggerInputTypes.MONTHLY
        | typeof SchedulableTriggerInputTypes.YEARLY
      [key: string]: unknown
    }
  | { channelId: string }

export type SchedulableNotificationTriggerInput =
  | TimeIntervalTriggerInput
  | DateTriggerInput
  | Exclude<UnsupportedTriggerInput, { channelId: string }>

export type NotificationTriggerInput =
  null | TimeIntervalTriggerInput | DateTriggerInput | UnsupportedTriggerInput

export type NotificationRequestInput = {
  identifier?: string
  content: NotificationContentInput
  trigger: NotificationTriggerInput
}

export type NotificationContent = {
  title: string | null
  subtitle: string | null
  body: string | null
  data?: Record<string, unknown>
  categoryIdentifier: string | null
  sound: 'default' | null
  launchImageName: string | null
  badge: number | null
  attachments: Array<never>
  threadIdentifier: string | null
}

export type NotificationTrigger =
  | null
  | { type: typeof SchedulableTriggerInputTypes.TIME_INTERVAL; seconds: number; repeats: boolean }
  | { type: typeof SchedulableTriggerInputTypes.DATE; date: number }

export type NotificationRequest = {
  identifier: string
  content: NotificationContent
  trigger: NotificationTrigger
}

export type Notification = {
  /** Epoch milliseconds */
  date: number
  request: NotificationRequest
}

export type NotificationResponse = {
  notification: Notification
  actionIdentifier: string
  userText?: string
}

export type MaybeNotificationResponse = NotificationResponse | null | undefined

export type NotificationBehavior = {
  /** @deprecated use `shouldShowBanner` and `shouldShowList` */
  shouldShowAlert?: boolean
  shouldShowBanner: boolean
  shouldShowList: boolean
  /** Ignored: the system decides */
  shouldPlaySound: boolean
  /** Ignored */
  shouldSetBadge: boolean
  /** Ignored */
  priority?: AndroidNotificationPriority
}

export class NotificationTimeoutError extends Error {
  readonly code = 'ERR_NOTIFICATION_TIMEOUT'
  info: { notification: Notification; id: string }

  constructor(notificationId: string, notification: Notification) {
    super(`Notification handling timed out for ID ${notificationId}.`)
    this.name = 'NotificationTimeoutError'
    this.info = { id: notificationId, notification }
  }
}

export type NotificationHandlingError = NotificationTimeoutError | Error

export type NotificationHandler = {
  handleNotification: (notification: Notification) => Promise<NotificationBehavior>
  handleSuccess?: (notificationId: string) => void
  handleError?: (notificationId: string, error: NotificationHandlingError) => void
}

export type NotificationPermissionsStatus = PermissionResponse & {
  android?: { importance: number; interruptionFilter?: number }
  ios?: Record<string, unknown>
}

export type NotificationPermissionsRequest = {
  ios?: Record<string, unknown>
  android?: object
}

export type DevicePushToken = { type: string; data: unknown }
export type ExpoPushToken = { type: 'expo'; data: string }
export type PushTokenListener = (token: DevicePushToken) => void

type Remote = ReactNativeElectron['notifications']

function getRemote(): Remote | undefined {
  return typeof window === 'undefined' ? undefined : window.ReactNativeElectron?.notifications
}

function unavailable(method: string, hint?: string): UnavailabilityError {
  return new UnavailabilityError('Notifications', method, hint)
}

function withRemote<T>(method: string, call: (remote: Remote) => Promise<T>): Promise<T> {
  return callRemote('notifications', method, () => {
    const remote = getRemote()
    if (remote == null) {
      throw new Error(`No handler registered for rne:notifications:${method}`)
    }
    return call(remote)
  })
}

function toRequest(record: NotificationRequestRecord): NotificationRequest {
  const { content, trigger } = record
  const request: NotificationRequest = {
    identifier: record.identifier,
    content: {
      title: content.title ?? null,
      subtitle: content.subtitle ?? null,
      body: content.body ?? null,
      categoryIdentifier: null,
      sound: content.sound === false ? null : 'default',
      launchImageName: null,
      badge: null,
      attachments: [],
      threadIdentifier: null,
    },
    trigger:
      trigger?.type === 'timeInterval'
        ? { type: 'timeInterval', seconds: trigger.seconds, repeats: trigger.repeats === true }
        : trigger,
  }
  if (content.data != null) {
    request.content.data = content.data
  }
  return request
}

function toNotification(record: NotificationRecord): Notification {
  return { date: record.date, request: toRequest(record.request) }
}

function toResponse(record: NotificationResponseRecord): NotificationResponse {
  return {
    notification: toNotification(record.notification),
    actionIdentifier: record.actionIdentifier,
  }
}

// Listeners of this page, the preload is subscribed once

const receivedListeners = new Set<(notification: Notification) => void>()
const responseListeners = new Set<(response: NotificationResponse) => void>()
const clearedListeners = new Set<() => void>()
let handler: NotificationHandler | null = null

function subscribe<T>(listeners: Set<T>, listener: T): EventSubscription {
  listeners.add(listener)
  return {
    remove() {
      listeners.delete(listener)
    },
  }
}

async function handleNotification(remote: Remote, requestId: string, record: NotificationRecord) {
  const current = handler
  if (current == null) {
    await remote.handled(requestId, null)
    return
  }
  const notification = toNotification(record)
  const { identifier } = record.request
  let behavior: NotificationBehaviorRecord | null = null
  try {
    behavior = await current.handleNotification(notification)
  } catch (error) {
    await remote.handled(requestId, null)
    current.handleError?.(identifier, error as Error)
    return
  }
  await remote.handled(requestId, behavior)
  current.handleSuccess?.(identifier)
}

const initialRemote = getRemote()
if (initialRemote != null) {
  initialRemote.addListener('received', (record) => {
    const notification = toNotification(record)
    for (const listener of [...receivedListeners]) {
      listener(notification)
    }
  })
  initialRemote.addListener('response', (record) => {
    const response = toResponse(record)
    for (const listener of [...responseListeners]) {
      listener(response)
    }
  })
  initialRemote.addListener('handle', (requestId, record) => {
    void handleNotification(initialRemote, requestId, record)
  })
  initialRemote.addListener('handleError', (identifier) => {
    // Main only reports the identifier: the notification is not shown
    const notification: Notification = {
      date: Date.now(),
      request: toRequest({ identifier, content: {}, trigger: null }),
    }
    handler?.handleError?.(identifier, new NotificationTimeoutError(identifier, notification))
  })
}

// Scheduling

function toTriggerRequest(trigger: NotificationTriggerInput): unknown {
  if (trigger == null) {
    return null
  }
  if (!('type' in trigger)) {
    throw unavailable('scheduleNotificationAsync', 'channel triggers are Android only')
  }
  if (trigger.type === SchedulableTriggerInputTypes.DATE) {
    const { date } = trigger as DateTriggerInput
    return { type: 'date', date: date instanceof Date ? date.getTime() : date }
  }
  if (trigger.type === SchedulableTriggerInputTypes.TIME_INTERVAL) {
    const { seconds, repeats } = trigger as TimeIntervalTriggerInput
    return repeats == null
      ? { type: 'timeInterval', seconds }
      : { type: 'timeInterval', seconds, repeats }
  }
  throw unavailable('scheduleNotificationAsync', `the "${trigger.type}" trigger is not supported`)
}

/** Shows a notification now or later, resolves with its identifier */
export async function scheduleNotificationAsync(
  request: NotificationRequestInput,
): Promise<string> {
  const trigger = toTriggerRequest(request.trigger)
  return await withRemote('scheduleNotificationAsync', (remote) =>
    remote.schedule(
      request.identifier == null
        ? { content: request.content, trigger }
        : { identifier: request.identifier, content: request.content, trigger },
    ),
  )
}

export function cancelScheduledNotificationAsync(identifier: string): Promise<void> {
  return withRemote('cancelScheduledNotificationAsync', (remote) =>
    remote.cancelScheduled(identifier),
  )
}

/** Cancels the notifications scheduled by this window */
export function cancelAllScheduledNotificationsAsync(): Promise<void> {
  return withRemote('cancelAllScheduledNotificationsAsync', (remote) => remote.cancelAllScheduled())
}

/** The notifications scheduled by this window */
export async function getAllScheduledNotificationsAsync(): Promise<Array<NotificationRequest>> {
  const records = await withRemote('getAllScheduledNotificationsAsync', (remote) =>
    remote.getAllScheduled(),
  )
  return records.map(toRequest)
}

/** Epoch milliseconds of the next trigger: time interval and date triggers only */
export async function getNextTriggerDateAsync(
  trigger: SchedulableNotificationTriggerInput,
): Promise<number | null> {
  if (trigger.type === SchedulableTriggerInputTypes.TIME_INTERVAL) {
    return Date.now() + (trigger as TimeIntervalTriggerInput).seconds * 1000
  }
  if (trigger.type === SchedulableTriggerInputTypes.DATE) {
    const { date } = trigger as DateTriggerInput
    return date instanceof Date ? date.getTime() : date
  }
  throw unavailable('getNextTriggerDateAsync', `the "${trigger.type}" trigger is not supported`)
}

// Presented notifications

/** The notifications shown by this window that are not closed yet */
export async function getPresentedNotificationsAsync(): Promise<Array<Notification>> {
  const records = await withRemote('getPresentedNotificationsAsync', (remote) =>
    remote.getPresented(),
  )
  return records.map(toNotification)
}

export function dismissNotificationAsync(notificationIdentifier: string): Promise<void> {
  return withRemote('dismissNotificationAsync', (remote) => remote.dismiss(notificationIdentifier))
}

/** Dismisses the notifications shown by this window */
export function dismissAllNotificationsAsync(): Promise<void> {
  return withRemote('dismissAllNotificationsAsync', (remote) => remote.dismissAll())
}

// Events

export function addNotificationReceivedListener(
  listener: (event: Notification) => void,
): EventSubscription {
  return subscribe(receivedListeners, listener)
}

export function addNotificationResponseReceivedListener(
  listener: (event: NotificationResponse) => void,
): EventSubscription {
  return subscribe(responseListeners, listener)
}

export function addNotificationResponseClearedListener(listener: () => void): EventSubscription {
  return subscribe(clearedListeners, listener)
}

/** Never called: no notifications are dropped on desktop */
export function addNotificationsDroppedListener(_listener: () => void): EventSubscription {
  return { remove() {} }
}

/** Never called: push notifications are not supported */
export function addPushTokenListener(_listener: PushTokenListener): EventSubscription {
  return { remove() {} }
}

/** The last notification clicked in this window, kept across reloads */
export function getLastNotificationResponse(): NotificationResponse | null {
  const remote = getRemote()
  if (remote == null) {
    return null
  }
  const record = callRemoteSync('notifications', 'getLastNotificationResponse', () =>
    remote.getLastResponseSync(),
  )
  return record == null ? null : toResponse(record)
}

export async function getLastNotificationResponseAsync(): Promise<NotificationResponse | null> {
  const record = await withRemote('getLastNotificationResponseAsync', (remote) =>
    remote.getLastResponse(),
  )
  return record == null ? null : toResponse(record)
}

export function clearLastNotificationResponse(): void {
  void clearLastNotificationResponseAsync()
}

export async function clearLastNotificationResponseAsync(): Promise<void> {
  const cleared = withRemote('clearLastNotificationResponseAsync', (remote) =>
    remote.clearLastResponse(),
  )
  for (const listener of [...clearedListeners]) {
    listener()
  }
  await cleared
}

function determineNextResponse(
  previous: MaybeNotificationResponse,
  next: NotificationResponse | null,
): MaybeNotificationResponse {
  if (next == null) {
    return null
  }
  return previous?.notification.request.identifier === next.notification.request.identifier &&
    previous.actionIdentifier === next.actionIdentifier
    ? previous
    : next
}

/** `undefined` until loaded, then the last response or `null` */
export function useLastNotificationResponse(): MaybeNotificationResponse {
  const [response, setResponse] = useState<MaybeNotificationResponse>(undefined)
  useLayoutEffect(() => {
    setResponse((previous) => determineNextResponse(previous, getLastNotificationResponse()))
    const received = addNotificationResponseReceivedListener((next) => {
      setResponse((previous) => determineNextResponse(previous, next))
    })
    const cleared = addNotificationResponseClearedListener(() => {
      setResponse(null)
    })
    return () => {
      received.remove()
      cleared.remove()
    }
  }, [])
  return response
}

/**
 * Called for the notifications of a focused window: they are shown only if the handler returns
 * `shouldShowBanner` or `shouldShowList`. Without handler, they are not shown.
 */
export function setNotificationHandler(next: NotificationHandler | null): void {
  handler = next
  void getRemote()
    ?.setHasHandler(next != null)
    .catch(() => {})
}

// Permissions and badge

async function getPermissions(method: string): Promise<NotificationPermissionsStatus> {
  const supported = await withRemote(method, (remote) => remote.isSupported())
  return {
    status: supported ? PermissionStatus.GRANTED : PermissionStatus.DENIED,
    granted: supported,
    canAskAgain: false,
    expires: 'never',
  }
}

/** Granted if the system supports notifications: there is no prompt on desktop */
export function getPermissionsAsync(): Promise<NotificationPermissionsStatus> {
  return getPermissions('getPermissionsAsync')
}

/** Same as `getPermissionsAsync()`: there is no prompt on desktop */
export function requestPermissionsAsync(
  _permissions?: NotificationPermissionsRequest,
): Promise<NotificationPermissionsStatus> {
  return getPermissions('requestPermissionsAsync')
}

const GRANTED_EXACT_ALARM: PermissionResponse = {
  status: PermissionStatus.GRANTED,
  granted: true,
  canAskAgain: true,
  expires: 'never',
}

/** Granted: Android only, as Expo on other platforms */
export function getExactAlarmPermissionsAsync(): Promise<PermissionResponse> {
  return Promise.resolve(GRANTED_EXACT_ALARM)
}

/** Granted: Android only, as Expo on other platforms */
export function requestExactAlarmPermissionsAsync(): Promise<PermissionResponse> {
  return Promise.resolve(GRANTED_EXACT_ALARM)
}

export function getBadgeCountAsync(): Promise<number> {
  return withRemote('getBadgeCountAsync', (remote) => remote.getBadgeCount())
}

/** Resolves `false` where the system has no badge (Windows) */
export function setBadgeCountAsync(badgeCount: number, _options?: object): Promise<boolean> {
  return withRemote('setBadgeCountAsync', (remote) => remote.setBadgeCount(badgeCount))
}

// Unsupported on desktop

function rejectUnavailable<T>(method: string): Promise<T> {
  return Promise.reject(unavailable(method))
}

export function getDevicePushTokenAsync(): Promise<DevicePushToken> {
  return rejectUnavailable('getDevicePushTokenAsync')
}

export function getExpoPushTokenAsync(_options?: object): Promise<ExpoPushToken> {
  return rejectUnavailable('getExpoPushTokenAsync')
}

export function unregisterForNotificationsAsync(): Promise<void> {
  return rejectUnavailable('unregisterForNotificationsAsync')
}

export function setAutoServerRegistrationEnabledAsync(_enabled: boolean): Promise<void> {
  return rejectUnavailable('setAutoServerRegistrationEnabledAsync')
}

export function subscribeToTopicAsync(_topic: string): Promise<null> {
  return rejectUnavailable('subscribeToTopicAsync')
}

export function unsubscribeFromTopicAsync(_topic: string): Promise<null> {
  return rejectUnavailable('unsubscribeFromTopicAsync')
}

export function registerTaskAsync(_taskName: string): Promise<null> {
  return rejectUnavailable('registerTaskAsync')
}

export function unregisterTaskAsync(_taskName: string): Promise<null> {
  return rejectUnavailable('unregisterTaskAsync')
}

export function getNotificationCategoriesAsync(): Promise<Array<never>> {
  return rejectUnavailable('getNotificationCategoriesAsync')
}

export function setNotificationCategoryAsync(
  _identifier: string,
  _actions: Array<unknown>,
  _options?: object,
): Promise<never> {
  return rejectUnavailable('setNotificationCategoryAsync')
}

export function deleteNotificationCategoryAsync(_identifier: string): Promise<boolean> {
  return rejectUnavailable('deleteNotificationCategoryAsync')
}

// Android only: Expo's values on other platforms

export function getNotificationChannelsAsync(): Promise<Array<never>> {
  return Promise.resolve([])
}

export function getNotificationChannelAsync(_channelId: string): Promise<null> {
  return Promise.resolve(null)
}

export function setNotificationChannelAsync(_channelId: string, _channel: object): Promise<null> {
  return Promise.resolve(null)
}

export function deleteNotificationChannelAsync(_channelId: string): Promise<void> {
  return Promise.resolve()
}

export function getNotificationChannelGroupsAsync(): Promise<Array<never>> {
  return Promise.resolve([])
}

export function getNotificationChannelGroupAsync(_groupId: string): Promise<null> {
  return Promise.resolve(null)
}

export function setNotificationChannelGroupAsync(_groupId: string, _group: object): Promise<null> {
  return Promise.resolve(null)
}

export function deleteNotificationChannelGroupAsync(_groupId: string): Promise<void> {
  return Promise.resolve()
}
