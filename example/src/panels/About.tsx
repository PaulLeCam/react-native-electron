import { applicationName, nativeApplicationVersion } from 'expo-application'
import { deviceName, osName, osVersion, supportedCpuArchitectures, totalMemory } from 'expo-device'

import { Group, Panel, Row } from '../components'

const GIGABYTE = 1024 ** 3

export function AboutPanel() {
  return (
    <Panel
      description="React Native for Web components and Expo module APIs, running in an Electron window."
      title="About">
      <Group>
        <Row first label="Application" value={applicationName ?? 'Unknown'} />
        <Row label="Version" value={nativeApplicationVersion ?? 'Unknown'} />
      </Group>
      <Group>
        <Row
          first
          label="Operating system"
          value={osName == null ? 'Unknown' : `${osName} ${osVersion ?? ''}`.trim()}
        />
        <Row label="Computer name" value={deviceName ?? 'Unknown'} />
        <Row
          label="Memory"
          value={totalMemory == null ? 'Unknown' : `${Math.round(totalMemory / GIGABYTE)} GB`}
        />
        <Row label="Architecture" value={supportedCpuArchitectures?.join(', ') ?? 'Unknown'} />
      </Group>
    </Panel>
  )
}
