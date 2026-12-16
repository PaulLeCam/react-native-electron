import type * as Expo from 'expo-localization'

import * as Localization from '../../src/localization.js'
import type { NoMissingExports, SameEnum } from './parity.js'

export const localization: Pick<typeof Expo, 'getLocales' | 'useLocales'> = Localization

type ExpoCalendar = Omit<Expo.Calendar, 'calendar'> & {
  calendar: `${Expo.CalendarIdentifier}` | null
}
export const calendars: () => Array<ExpoCalendar> = Localization.getCalendars

export const names: NoMissingExports<typeof Expo, typeof Localization> = true
export const enumCalendarIdentifier: SameEnum<
  typeof Expo.CalendarIdentifier,
  typeof Localization.CalendarIdentifier
> = true
export const enumWeekday: SameEnum<typeof Expo.Weekday, typeof Localization.Weekday> = true
