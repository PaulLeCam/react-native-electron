import {
  allowScreenCaptureAsync,
  isAvailableAsync,
  preventScreenCaptureAsync,
} from 'expo-screen-capture'
import { useEffect, useState } from 'react'
import { Switch } from 'react-native-electron'

import { Group, Note, Panel, Row } from '../components'
import { usePalette } from '../theme'

const KEY = 'privacy'

export function PrivacyPanel({
  hidden,
  onChange,
}: {
  hidden: boolean
  onChange: (hidden: boolean) => void
}) {
  const palette = usePalette()
  const [available, setAvailable] = useState<boolean | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    isAvailableAsync().then(setAvailable, () => setAvailable(false))
  }, [])

  const onValueChange = (next: boolean) => {
    setError(null)
    ;(next ? preventScreenCaptureAsync(KEY) : allowScreenCaptureAsync(KEY)).then(
      () => onChange(next),
      (reason: Error) => setError(`Couldn’t change the setting: ${reason.message}`),
    )
  }

  let note = hidden
    ? 'Screenshots, screen recordings and screen sharing show this window as blank.'
    : 'Screenshots and screen recordings show this window.'
  if (available === false) {
    note = 'Hiding windows from screen capture is supported on macOS and Windows only.'
  }

  return (
    <Panel
      description="Hide sensitive content, such as passwords or payment details, from screen capture."
      title="Privacy">
      <Group>
        <Row first label="Hide this window from screen capture">
          <Switch
            aria-label="Hide this window from screen capture"
            disabled={available !== true}
            onValueChange={onValueChange}
            thumbColor="#FFFFFF"
            trackColor={{ false: palette.switchTrack, true: palette.accent }}
            value={hidden}
          />
        </Row>
      </Group>
      <Note text={error ?? note} tone={error == null ? 'neutral' : 'caution'} />
    </Panel>
  )
}
