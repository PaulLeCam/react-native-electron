import { callRemoteSync } from './renderer/remoteSync.js'

export type Locale = {
  languageTag: string
  languageCode: string | null
  languageScriptCode: string | null
  regionCode: string | null
  languageRegionCode: string | null
  currencyCode: string | null
  currencySymbol: string | null
  languageCurrencyCode: string | null
  languageCurrencySymbol: string | null
  decimalSeparator: string | null
  digitGroupingSeparator: string | null
  textDirection: 'ltr' | 'rtl'
  measurementSystem: 'metric' | 'us' | 'uk' | null
  temperatureUnit: 'celsius' | 'fahrenheit' | null
}

/** Expo's `CalendarIdentifier` values, the Unicode calendar identifiers */
export const CalendarIdentifier = {
  BUDDHIST: 'buddhist',
  CHINESE: 'chinese',
  COPTIC: 'coptic',
  DANGI: 'dangi',
  ETHIOAA: 'ethioaa',
  ETHIOPIC: 'ethiopic',
  GREGORY: 'gregory',
  GREGORIAN: 'gregory',
  HEBREW: 'hebrew',
  INDIAN: 'indian',
  ISLAMIC: 'islamic',
  ISLAMIC_CIVIL: 'islamic-civil',
  ISLAMIC_RGSA: 'islamic-rgsa',
  ISLAMIC_TBLA: 'islamic-tbla',
  ISLAMIC_UMALQURA: 'islamic-umalqura',
  ISO8601: 'iso8601',
  JAPANESE: 'japanese',
  PERSIAN: 'persian',
  ROC: 'roc',
} as const
export type CalendarIdentifier = (typeof CalendarIdentifier)[keyof typeof CalendarIdentifier]

/** Expo's `Weekday` values, 1 is Sunday */
export const Weekday = {
  SUNDAY: 1,
  MONDAY: 2,
  TUESDAY: 3,
  WEDNESDAY: 4,
  THURSDAY: 5,
  FRIDAY: 6,
  SATURDAY: 7,
} as const
export type Weekday = (typeof Weekday)[keyof typeof Weekday]

export type Calendar = {
  calendar: CalendarIdentifier | null
  uses24hourClock: boolean | null
  /** 1 is Sunday, 7 is Saturday */
  firstWeekday: 1 | 2 | 3 | 4 | 5 | 6 | 7 | null
  timeZone: string | null
}

type LocaleInfo = Intl.Locale & {
  getTextInfo?: () => { direction?: string }
  textInfo?: { direction?: string }
  getWeekInfo?: () => { firstDay?: number }
  weekInfo?: { firstDay?: number }
}

const US_MEASUREMENT_REGIONS = new Set(['US', 'LR', 'MM'])
const FAHRENHEIT_REGIONS = new Set(['US', 'LR'])

function getSystemLanguages(): Array<string> {
  const remote = window.ReactNativeElectron?.localization
  if (remote != null) {
    try {
      const languages = callRemoteSync('localization', 'getSystemLanguages', () =>
        remote.getSystemLanguages(),
      )
      if (languages.length > 0) {
        return languages
      }
    } catch (error) {
      console.warn('react-native-electron: system languages are not available', error)
    }
  }
  return navigator.languages.length > 0 ? [...navigator.languages] : ['en-US']
}

let languageTags: Array<string> | null = null
function getLanguageTags(): Array<string> {
  languageTags ??= getSystemLanguages()
  return languageTags
}

function toLocale(languageTag: string): Locale {
  const locale = new Intl.Locale(languageTag) as LocaleInfo
  const regionCode = locale.region ?? null
  const textInfo = locale.getTextInfo?.() ?? locale.textInfo
  const parts = new Intl.NumberFormat(languageTag).formatToParts(1000.1)
  return {
    languageTag,
    languageCode: locale.language ?? null,
    languageScriptCode: locale.script ?? null,
    regionCode,
    languageRegionCode: regionCode,
    currencyCode: null,
    currencySymbol: null,
    languageCurrencyCode: null,
    languageCurrencySymbol: null,
    decimalSeparator: parts.find((part) => part.type === 'decimal')?.value ?? null,
    digitGroupingSeparator: parts.find((part) => part.type === 'group')?.value ?? null,
    textDirection: textInfo?.direction === 'rtl' ? 'rtl' : 'ltr',
    measurementSystem:
      regionCode == null ? null : US_MEASUREMENT_REGIONS.has(regionCode) ? 'us' : 'metric',
    temperatureUnit:
      regionCode == null ? null : FAHRENHEIT_REGIONS.has(regionCode) ? 'fahrenheit' : 'celsius',
  }
}

/** The system's preferred languages from `app.getPreferredSystemLanguages()`, first one first */
export function getLocales(): [Locale, ...Array<Locale>] {
  const [first, ...rest] = getLanguageTags()
  return [toLocale(first ?? 'en-US'), ...rest.map(toLocale)]
}

export function getCalendars(): [Calendar, ...Array<Calendar>] {
  const [languageTag = 'en-US'] = getLanguageTags()
  const options = new Intl.DateTimeFormat(languageTag).resolvedOptions()
  const hourCycle = new Intl.DateTimeFormat(languageTag, { hour: 'numeric' }).resolvedOptions()
    .hourCycle
  const locale = new Intl.Locale(languageTag) as LocaleInfo
  const firstDay = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay
  return [
    {
      calendar: (options.calendar as CalendarIdentifier | undefined) ?? null,
      timeZone: options.timeZone ?? null,
      uses24hourClock: hourCycle == null ? null : hourCycle === 'h23' || hourCycle === 'h24',
      // Intl uses 1 for Monday and 7 for Sunday, Expo uses 1 for Sunday
      firstWeekday: firstDay == null ? null : (((firstDay % 7) + 1) as Calendar['firstWeekday']),
    },
  ]
}

/** Same as `getLocales()`, does not update when the system languages change */
export function useLocales(): [Locale, ...Array<Locale>] {
  return getLocales()
}

/** Same as `getCalendars()`, does not update when the system settings change */
export function useCalendars(): [Calendar, ...Array<Calendar>] {
  return getCalendars()
}
