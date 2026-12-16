function isURL(value: string): boolean {
  if (value.startsWith('-')) {
    return false
  }
  try {
    // Single-letter protocols are Windows drive letters, such as "C:\path"
    return new URL(value).protocol.length > 2
  } catch {
    return false
  }
}

export function getURLFromArgv(argv: ReadonlyArray<string>): string | null {
  return argv.slice(1).findLast(isURL) ?? null
}
