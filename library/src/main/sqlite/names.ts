export const MEMORY_DATABASE = ':memory:'

/** A database name is a file name in the databases directory, or `:memory:` */
export function isValidDatabaseName(name: unknown): name is string {
  if (typeof name !== 'string') {
    return false
  }
  if (name === MEMORY_DATABASE) {
    return true
  }
  return name !== '' && name !== '.' && name !== '..' && !/[/\\\0]/.test(name)
}
