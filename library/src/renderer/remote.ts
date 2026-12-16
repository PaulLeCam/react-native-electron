import type { ModuleName } from '../shared/channels.js'
import { UnavailabilityError } from '../shared/errors.js'

function isMissingHandler(error: unknown): boolean {
  return error instanceof Error && error.message.includes('No handler registered')
}

// Main reports unsupported inputs as `ERR_UNAVAILABLE: <reason>`, errors lose their code over IPC
const UNAVAILABLE = /ERR_UNAVAILABLE: (.*)$/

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
    const unavailable = error instanceof Error ? UNAVAILABLE.exec(error.message) : null
    if (unavailable != null) {
      throw new UnavailabilityError(module, method, unavailable[1])
    }
    throw error
  }
}
