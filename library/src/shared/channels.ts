export type ModuleName = 'alert' | 'clipboard' | 'linking'

export function channel(module: ModuleName, method: string): string {
  return `rne:${module}:${method}`
}
