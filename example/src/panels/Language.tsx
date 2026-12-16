import { getCalendars, getLocales } from 'expo-localization'

import { Group, Note, Panel, Row } from '../components'

const MEASUREMENT_SYSTEMS = { metric: 'Metric', us: 'US customary', uk: 'Imperial' }

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

const languageNames = new Intl.DisplayNames(undefined, { type: 'language' })

export function LanguagePanel() {
  const locales = getLocales()
  const [calendar] = getCalendars()
  const [preferred] = locales

  return (
    <Panel
      description="Format dates, numbers and text using the languages and region set in the system settings."
      title="Language & region">
      <Group>
        {locales.map((locale, index) => (
          <Row
            first={index === 0}
            key={locale.languageTag}
            label={index === 0 ? 'Preferred language' : 'Also understood'}
            value={`${languageNames.of(locale.languageTag) ?? locale.languageTag} (${locale.languageTag})`}
          />
        ))}
      </Group>
      <Group>
        <Row first label="Decimal separator" value={preferred.decimalSeparator ?? 'Unknown'} />
        <Row
          label="Measurement system"
          value={
            preferred.measurementSystem == null
              ? 'Not set by the language'
              : MEASUREMENT_SYSTEMS[preferred.measurementSystem]
          }
        />
        <Row
          label="Text direction"
          value={preferred.textDirection === 'rtl' ? 'Right to left' : 'Left to right'}
        />
        <Row label="Time zone" value={calendar.timeZone ?? 'Unknown'} />
        <Row
          label="Clock"
          value={
            calendar.uses24hourClock == null
              ? 'Unknown'
              : calendar.uses24hourClock
                ? '24-hour'
                : '12-hour'
          }
        />
        <Row
          label="First day of the week"
          value={calendar.firstWeekday == null ? 'Unknown' : WEEKDAYS[calendar.firstWeekday - 1]}
        />
      </Group>
      <Note text="Restart the app after changing the system languages." />
    </Panel>
  )
}
