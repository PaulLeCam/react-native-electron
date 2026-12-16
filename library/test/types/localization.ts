import type * as Expo from 'expo-localization'

import * as Localization from '../../src/localization.js'

export const localization: Pick<typeof Expo, 'getLocales' | 'useLocales'> = Localization

type ExpoCalendar = Omit<Expo.Calendar, 'calendar'> & {
  calendar: `${Expo.CalendarIdentifier}` | null
}
export const calendars: () => Array<ExpoCalendar> = Localization.getCalendars
