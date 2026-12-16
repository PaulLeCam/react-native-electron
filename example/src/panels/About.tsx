import { applicationName, nativeApplicationVersion } from 'expo-application'
import { Platform } from 'react-native-electron'

import { Group, Panel, Row } from '../components'

const OS_NAMES: Record<string, string> = { darwin: 'macOS', linux: 'Linux', win32: 'Windows' }

export function AboutPanel() {
  return (
    <Panel
      description="React Native for Web components and Expo module APIs, running in an Electron window."
      title="About">
      <Group>
        <Row first label="Application" value={applicationName ?? 'Unknown'} />
        <Row label="Version" value={nativeApplicationVersion ?? 'Unknown'} />
        <Row label="Operating system" value={OS_NAMES[Platform.nativeOS] ?? Platform.nativeOS} />
      </Group>
    </Panel>
  )
}
