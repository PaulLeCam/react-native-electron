import { useKeepAwake } from 'expo-keep-awake'
import { Switch } from 'react-native-electron'

import { Group, Note, Panel, Row } from '../components'
import { usePalette } from '../theme'

/** Mounted by the app while the switch is on, so it stays on in other sections */
export function KeepDisplayAwake() {
  useKeepAwake('example')
  return null
}

export function KeepAwakePanel({
  enabled,
  onChange,
}: {
  enabled: boolean
  onChange: (enabled: boolean) => void
}) {
  const palette = usePalette()
  return (
    <Panel
      description="Stop the display from dimming or sleeping, for example while presenting or playing a video."
      title="Keep awake">
      <Group>
        <Row first label="Keep the display awake">
          <Switch
            thumbColor="#FFFFFF"
            trackColor={{ false: palette.switchTrack, true: palette.accent }}
            aria-label="Keep the display awake"
            onValueChange={onChange}
            value={enabled}
          />
        </Row>
      </Group>
      <Note
        text={
          enabled
            ? 'The display stays on until you turn this off, reload or close the window.'
            : 'The display follows the system energy settings.'
        }
      />
    </Panel>
  )
}
