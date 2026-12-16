import { ipcMain } from 'electron'

import { type AttachFunction, createAttach } from './main/attach.js'
import { register as alert } from './main/modules/alert.js'
import { register as appearance } from './main/modules/appearance.js'
import { register as application } from './main/modules/application.js'
import { register as appState } from './main/modules/appState.js'
import { register as clipboard } from './main/modules/clipboard.js'
import { register as device } from './main/modules/device.js'
import { register as keepAwake } from './main/modules/keepAwake.js'
import { register as linking } from './main/modules/linking.js'
import { register as localization } from './main/modules/localization.js'
import { register as notifications } from './main/modules/notifications.js'
import { register as print } from './main/modules/print.js'
import { register as screenCapture } from './main/modules/screenCapture.js'
import { register as secureStore } from './main/modules/secureStore.js'
import { register as sqlite } from './main/modules/sqlite.js'

export { getURLFromArgv } from './main/argv.js'
export type {
  AttachFunction,
  AttachOptions,
  ModuleOptions,
  SQLiteModuleOptions,
} from './main/attach.js'
export { handleDeepLinks } from './main/deepLinks.js'
export { sendOpenURL } from './main/modules/linking.js'
export type { Origins } from './main/origins.js'
export { SQLiteStorage, Storage } from './main/sqlite/storage.js'
export type { ModuleName } from './shared/channels.js'

export const attach: AttachFunction = createAttach(
  {
    alert,
    appearance,
    application,
    appState,
    clipboard,
    device,
    keepAwake,
    linking,
    localization,
    notifications,
    print,
    screenCapture,
    secureStore,
    sqlite,
  },
  { ipcMain },
)
