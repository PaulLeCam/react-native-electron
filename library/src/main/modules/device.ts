import os from 'node:os'

import { channel } from '../../shared/channels.js'
import type { DeviceConstants } from '../../types.js'
import type { ModuleContext } from '../attach.js'

// The names of Expo's web implementation (ua-parser-js), which apps may compare against
const OS_NAMES: Record<string, string> = { darwin: 'Mac OS', win32: 'Windows', linux: 'Linux' }

function getConstants(): DeviceConstants {
  const brand = process.platform === 'darwin' ? 'Apple' : null
  return {
    osName: OS_NAMES[process.platform] ?? process.platform,
    // The OS version, os.release() is the kernel version on macOS
    osVersion: process.getSystemVersion(),
    osBuildId: os.version(),
    deviceName: os.hostname(),
    totalMemory: os.totalmem(),
    supportedCpuArchitectures: [os.arch()],
    brand,
    manufacturer: brand,
  }
}

export function register({ handle, onSync }: ModuleContext): void {
  onSync(channel('device', 'constants'), () => getConstants())
  handle(channel('device', 'getUptime'), () => os.uptime() * 1000)
}
