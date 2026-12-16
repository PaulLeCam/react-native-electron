import type { ModuleName } from '../shared/channels.js'
import { UnavailabilityError } from '../shared/errors.js'

function isMissingHandler(error: unknown): boolean {
  return error instanceof Error && error.message.includes('No handler registered')
}

export async function callRemote<T>(
  module: ModuleName,
  method: string,
  call: () => Promise<T>,
): Promise<T> {
  try {
    return await call()
  } catch (error) {
    if (isMissingHandler(error)) {
      throw new UnavailabilityError(module, method, `enable "${module}" in attach()`)
    }
    throw error
  }
}
