export class UnavailabilityError extends Error {
  readonly code: 'ERR_UNAVAILABLE' = 'ERR_UNAVAILABLE'

  constructor(moduleName: string, propertyName: string, hint?: string) {
    super(
      `The method or property ${moduleName}.${propertyName} is not available on Electron${hint ? `: ${hint}` : ''}`,
    )
    this.name = 'UnavailabilityError'
  }
}
