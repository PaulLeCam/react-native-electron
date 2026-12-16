import {
  addDatabaseChangeListener,
  type DatabaseChangeEvent,
  type SQLiteDatabase,
  SQLiteProvider,
  useSQLiteContext,
} from 'expo-sqlite'
import { Storage } from 'expo-sqlite/kv-store'
import { useCallback, useEffect, useState } from 'react'

import { Actions, Button, Field, Group, Note, Panel, Row } from '../components'

const DATABASE = 'example.db'
const STORE_KEY = 'value'

type Item = { id: number; text: string }

async function createSchema(db: SQLiteDatabase) {
  await db.execAsync(
    'CREATE TABLE IF NOT EXISTS items (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT NOT NULL)',
  )
}

function readStoredValue(): string {
  try {
    return Storage.getItemSync(STORE_KEY) ?? ''
  } catch {
    return ''
  }
}

function describeChange(change: DatabaseChangeEvent): string {
  return `Change event: ${change.tableName} in ${change.databaseName}, row ${change.rowId}`
}

function DatabaseDemo() {
  const db = useSQLiteContext()
  const [items, setItems] = useState<Array<Item>>([])
  const [text, setText] = useState('')
  const [stored, setStored] = useState(readStoredValue)
  const [note, setNote] = useState('Every window of the app opens the same database file.')

  const refresh = useCallback(() => {
    db.getAllAsync<Item>('SELECT id, text FROM items ORDER BY id').then(
      setItems,
      (error: Error) => {
        setNote(error.message)
      },
    )
  }, [db])

  useEffect(() => {
    refresh()
    const subscription = addDatabaseChangeListener((change) => {
      if (change.tableName === 'items') {
        setNote(describeChange(change))
        refresh()
      }
    })
    return () => {
      subscription.remove()
    }
  }, [refresh])

  const run = (action: () => Promise<void>) => {
    action().catch((error: Error) => {
      setNote(error.message)
    })
  }

  return (
    <>
      <Group>
        <Row first label="Database" value={db.databasePath} />
        {items.length === 0 ? (
          <Row label="Table items" value="Empty" />
        ) : (
          items.map((item) => (
            <Row key={item.id} label={`Row ${item.id}`}>
              <Button
                label={`Delete "${item.text}"`}
                onPress={() => {
                  run(async () => {
                    await db.runAsync('DELETE FROM items WHERE id = ?', item.id)
                  })
                }}
              />
            </Row>
          ))
        )}
      </Group>
      <Field label="Text" onChangeText={setText} value={text} />
      <Actions>
        <Button
          label="Insert row"
          onPress={() => {
            run(async () => {
              if (text.trim() === '') {
                setNote('Type some text first.')
                return
              }
              await db.runAsync('INSERT INTO items (text) VALUES (?)', text.trim())
              setText('')
            })
          }}
          primary
        />
        <Button
          label="Open another window"
          onPress={() => {
            window.open(window.location.href)
          }}
        />
      </Actions>
      <Note text={note} />
      <Group>
        <Row first label="Key-value store" value={`Storage, key "${STORE_KEY}"`} />
      </Group>
      <Field
        label="Stored value"
        onChangeText={(value) => {
          setStored(value)
          Storage.setItem(STORE_KEY, value).catch((error: Error) => {
            setNote(error.message)
          })
        }}
        value={stored}
      />
    </>
  )
}

export function SQLitePanel() {
  const [error, setError] = useState<string | null>(null)
  return (
    <Panel
      description="Run SQL on a database file of the app with expo-sqlite's API. Windows receive change events for writes made by the others, and the key-value store keeps a value between launches, read synchronously on load."
      title="SQLite">
      {error == null ? (
        <SQLiteProvider
          databaseName={DATABASE}
          onError={(reason) => {
            setError(reason.message)
          }}
          onInit={createSchema}
          options={{ enableChangeListener: true }}>
          <DatabaseDemo />
        </SQLiteProvider>
      ) : (
        <Note text={error} tone="caution" />
      )}
    </Panel>
  )
}
