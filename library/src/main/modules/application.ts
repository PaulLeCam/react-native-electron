import { app } from 'electron'

import { channel } from '../../shared/channels.js'
import type { ApplicationConstants } from '../../types.js'
import type { ModuleContext } from '../attach.js'

export function register({ onSync }: ModuleContext): void {
  onSync(
    channel('application', 'constants'),
    (): ApplicationConstants => ({
      applicationName: app.getName(),
      nativeApplicationVersion: app.getVersion(),
    }),
  )
}
