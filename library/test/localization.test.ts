import { afterEach, describe, expect, test, vi } from 'vitest'

async function load(reply: unknown, languages: Array<string> = ['en-GB']) {
  vi.resetModules()
  vi.stubGlobal('window', {
    ReactNativeElectron: { localization: { getSystemLanguages: () => reply } },
  })
  vi.stubGlobal('navigator', { languages })
  return await import('../src/localization.js')
}

describe('/localization', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  test('maps fr-FR', async () => {
    const { getLocales } = await load({ ok: true, value: ['fr-FR', 'en-US'] })
    expect(getLocales()[0]).toMatchObject({
      languageTag: 'fr-FR',
      languageCode: 'fr',
      regionCode: 'FR',
      languageRegionCode: 'FR',
      decimalSeparator: ',',
      measurementSystem: 'metric',
      temperatureUnit: 'celsius',
      textDirection: 'ltr',
      currencyCode: null,
    })
  })

  test('maps en-US', async () => {
    const { getLocales } = await load({ ok: true, value: ['fr-FR', 'en-US'] })
    expect(getLocales()[1]).toMatchObject({
      languageCode: 'en',
      regionCode: 'US',
      decimalSeparator: '.',
      digitGroupingSeparator: ',',
      measurementSystem: 'us',
      temperatureUnit: 'fahrenheit',
    })
  })

  test('language without region', async () => {
    const { getLocales } = await load({ ok: true, value: ['de'] })
    expect(getLocales()[0]).toMatchObject({ languageCode: 'de', regionCode: null })
  })

  test('detects right-to-left languages', async () => {
    const { getLocales } = await load({ ok: true, value: ['ar-EG'] })
    expect(getLocales()[0].textDirection).toBe('rtl')
  })

  test('falls back to navigator.languages when not attached', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { getLocales } = await load(null, ['es-ES'])
    expect(getLocales().map((locale) => locale.languageTag)).toEqual(['es-ES'])
  })

  test('returns calendars with Expo weekday numbering', async () => {
    const { getCalendars } = await load({ ok: true, value: ['fr-FR'] })
    const [calendar] = getCalendars()
    expect(calendar.firstWeekday).toBe(2)
    expect(calendar.uses24hourClock).toBe(true)
    expect(typeof calendar.timeZone).toBe('string')
    expect(calendar.calendar).toBe('gregory')
  })
})
