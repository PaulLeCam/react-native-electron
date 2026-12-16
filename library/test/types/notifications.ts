import type * as Expo from 'expo-notifications'

import * as Notifications from '../../src/notifications.js'
import type { NoMissingExports, SameEnum } from './parity.js'

// Functions returning Expo enums (notification triggers, permission statuses) are left out:
// Expo's enums are nominal, our values are plain constants with the same values

export const notifications: Pick<
  typeof Expo,
  | 'scheduleNotificationAsync'
  | 'cancelScheduledNotificationAsync'
  | 'cancelAllScheduledNotificationsAsync'
  | 'getNextTriggerDateAsync'
  | 'dismissNotificationAsync'
  | 'dismissAllNotificationsAsync'
  | 'addNotificationResponseClearedListener'
  | 'addNotificationsDroppedListener'
  | 'clearLastNotificationResponse'
  | 'clearLastNotificationResponseAsync'
  | 'getBadgeCountAsync'
  | 'setBadgeCountAsync'
  | 'unregisterForNotificationsAsync'
  | 'setAutoServerRegistrationEnabledAsync'
  | 'subscribeToTopicAsync'
  | 'unsubscribeFromTopicAsync'
  | 'registerTaskAsync'
  | 'unregisterTaskAsync'
  | 'getNotificationChannelsAsync'
  | 'getNotificationChannelAsync'
  | 'setNotificationChannelAsync'
  | 'deleteNotificationChannelAsync'
  | 'getNotificationChannelGroupsAsync'
  | 'getNotificationChannelGroupAsync'
  | 'setNotificationChannelGroupAsync'
  | 'deleteNotificationChannelGroupAsync'
  | 'getNotificationCategoriesAsync'
  | 'setNotificationCategoryAsync'
  | 'deleteNotificationCategoryAsync'
> = Notifications
export const names: NoMissingExports<typeof Expo, typeof Notifications> = true
export const enumSchedulableTriggerInputTypes: SameEnum<
  typeof Expo.SchedulableTriggerInputTypes,
  typeof Notifications.SchedulableTriggerInputTypes
> = true
export const enumPermissionStatus: SameEnum<
  typeof Expo.PermissionStatus,
  typeof Notifications.PermissionStatus
> = true
export const enumAndroidNotificationPriority: SameEnum<
  typeof Expo.AndroidNotificationPriority,
  typeof Notifications.AndroidNotificationPriority
> = true
export const enumIosAlertStyle: SameEnum<
  typeof Expo.IosAlertStyle,
  typeof Notifications.IosAlertStyle
> = true
export const enumIosAllowsPreviews: SameEnum<
  typeof Expo.IosAllowsPreviews,
  typeof Notifications.IosAllowsPreviews
> = true
export const enumIosAuthorizationStatus: SameEnum<
  typeof Expo.IosAuthorizationStatus,
  typeof Notifications.IosAuthorizationStatus
> = true
export const enumAndroidNotificationVisibility: SameEnum<
  typeof Expo.AndroidNotificationVisibility,
  typeof Notifications.AndroidNotificationVisibility
> = true
export const enumAndroidAudioContentType: SameEnum<
  typeof Expo.AndroidAudioContentType,
  typeof Notifications.AndroidAudioContentType
> = true
export const enumAndroidImportance: SameEnum<
  typeof Expo.AndroidImportance,
  typeof Notifications.AndroidImportance
> = true
export const enumAndroidAudioUsage: SameEnum<
  typeof Expo.AndroidAudioUsage,
  typeof Notifications.AndroidAudioUsage
> = true
export const enumBackgroundNotificationTaskResult: SameEnum<
  typeof Expo.BackgroundNotificationTaskResult,
  typeof Notifications.BackgroundNotificationTaskResult
> = true
export const defaultAction: typeof Expo.DEFAULT_ACTION_IDENTIFIER =
  Notifications.DEFAULT_ACTION_IDENTIFIER
