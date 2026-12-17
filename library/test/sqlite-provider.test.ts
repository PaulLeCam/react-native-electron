// @vitest-environment happy-dom
import { act, createElement, type ReactElement, type ReactNode, Suspense } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true

type SQLiteModule = typeof import('../src/sqlite.js')
type SQLiteProviderProps = import('../src/sqlite.js').SQLiteProviderProps

function createRemote() {
  let lastId = 0
  return {
    open: vi.fn(async (_name: string, _options: unknown) => ++lastId),
    close: vi.fn(async (_connection: number) => {}),
    exec: vi.fn(async (_connection: number, _source: string) => {}),
    getConstants: vi.fn(() => ({ ok: true, value: { defaultDatabaseDirectory: '/data/SQLite' } })),
  }
}

let SQLite: SQLiteModule
let remote: ReturnType<typeof createRemote>
let container: HTMLElement
let root: Root

/** Renders the path of the database of the closest provider */
function DatabasePath() {
  return SQLite.useSQLiteContext().databasePath
}

/** A provider rendering `child`, its props passed apart for `createElement` */
function provider(props: Omit<SQLiteProviderProps, 'children'>, child: ReactNode): ReactElement {
  return createElement(SQLite.SQLiteProvider, props as SQLiteProviderProps, child)
}

async function render(element: ReactElement): Promise<void> {
  await act(async () => {
    root.render(element)
  })
}

async function unmount(): Promise<void> {
  await act(async () => {
    root.unmount()
  })
}

beforeEach(async () => {
  vi.resetModules()
  remote = createRemote()
  Object.assign(window, { ReactNativeElectron: { sqlite: remote } })
  SQLite = await import('../src/sqlite.js')
  container = document.createElement('div')
  root = createRoot(container)
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(async () => {
  await unmount()
  vi.restoreAllMocks()
})

describe('SQLiteProvider', () => {
  test('opens the database for its children and closes it on unmount', async () => {
    await render(
      provider(
        {
          databaseName: 'app.db',
          options: { enableChangeListener: true },
        },
        createElement(DatabasePath),
      ),
    )
    expect(remote.open).toHaveBeenCalledWith('app.db', { enableChangeListener: true })
    expect(container.textContent).toBe('/data/SQLite/app.db')
    await unmount()
    expect(remote.close).toHaveBeenCalledWith(1)
  })

  test('runs onInit before rendering its children', async () => {
    const onInit = vi.fn(async (db: InstanceType<SQLiteModule['SQLiteDatabase']>) => {
      expect(container.textContent).toBe('')
      await db.execAsync('CREATE TABLE t (a)')
    })
    await render(provider({ databaseName: 'app.db', onInit }, 'ready'))
    expect(onInit).toHaveBeenCalledOnce()
    expect(remote.exec).toHaveBeenCalledWith(1, 'CREATE TABLE t (a)')
    expect(container.textContent).toBe('ready')
  })

  test('calls onError when the database fails to open', async () => {
    remote.open.mockRejectedValueOnce(new Error('Database "app.db" is not granted to this window'))
    const onError = vi.fn()
    await render(provider({ databaseName: 'app.db', onError }, 'ready'))
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('is not granted') }),
    )
    expect(container.textContent).toBe('')
  })

  test('suspends until the database is open with useSuspense', async () => {
    await render(
      createElement(
        Suspense,
        { fallback: 'loading' },
        provider(
          {
            databaseName: 'app.db',
            useSuspense: true,
          },
          createElement(DatabasePath),
        ),
      ),
    )
    expect(container.textContent).toBe('/data/SQLite/app.db')
  })

  test('rejects onError with useSuspense', async () => {
    await expect(
      render(
        provider(
          {
            databaseName: 'app.db',
            useSuspense: true,
            onError: () => {},
          },
          'ready',
        ),
      ),
    ).rejects.toThrow('Cannot use `onError` with `useSuspense`, use error boundaries instead.')
  })

  test('useSQLiteContext throws outside a provider', async () => {
    await expect(render(createElement(DatabasePath))).rejects.toThrow(
      'useSQLiteContext must be used within a <SQLiteProvider>',
    )
  })
})
