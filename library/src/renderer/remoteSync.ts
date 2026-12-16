import type { ModuleName } from '../shared/channels.js'
import { UnavailabilityError } from '../shared/errors.js'
import type { SyncReply } from '../types.js'

/**
 * Call a synchronous remote method, `undefined` meaning that no main process listener replied
 * because the window is not attached with the module
 */
export function callRemoteSync<T>(
  module: ModuleName,
  method: string,
  call: () => SyncReply<T> | undefined,
): T {
  const reply = call()
  if (reply == null) {
    throw new UnavailabilityError(module, method, `enable "${module}" in attach()`)
  }
  if (!reply.ok) {
    throw new Error(reply.error)
  }
  return reply.value
}
