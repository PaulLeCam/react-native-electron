import { type AttachFunction, createAttach } from './main/attach.js'
import { register as alert } from './main/modules/alert.js'
import { register as clipboard } from './main/modules/clipboard.js'
import { register as linking } from './main/modules/linking.js'

export { getURLFromArgv } from './main/argv.js'
export type { AttachFunction, AttachOptions } from './main/attach.js'
export { sendOpenURL } from './main/modules/linking.js'
export type { Origins } from './main/origins.js'
export type { ModuleName } from './shared/channels.js'

export const attach: AttachFunction = createAttach({ alert, clipboard, linking })
