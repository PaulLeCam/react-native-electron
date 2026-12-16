import * as SecureStore from 'expo-secure-store'
import { useEffect, useState } from 'react'

import { Actions, Button, Field, Group, Note, Panel, Row } from '../components'

const KEY = 'api-token'

export function SecureStoragePanel() {
  const [available, setAvailable] = useState<boolean | null>(null)
  const [value, setValue] = useState('')
  const [note, setNote] = useState(`Values are encrypted with the system keychain.`)

  useEffect(() => {
    SecureStore.isAvailableAsync().then(setAvailable)
  }, [])

  const run = (action: () => Promise<string>) => {
    action().then(setNote, (error: Error) => {
      setNote(error.message)
    })
  }

  return (
    <Panel
      description="Keep a secret such as an API token between launches. Only an encrypted copy is written to disk."
      title="Secure storage">
      <Group>
        <Row
          first
          label="Encryption"
          value={available == null ? 'Checking…' : available ? 'Available' : 'Not available'}
        />
        <Row label="Key" value={KEY} />
      </Group>
      <Field label="Token" onChangeText={setValue} value={value} />
      <Actions>
        <Button
          label="Save token"
          onPress={() => {
            run(async () => {
              await SecureStore.setItemAsync(KEY, value)
              return 'Saved the token.'
            })
          }}
          primary
        />
        <Button
          label="Load token"
          onPress={() => {
            run(async () => {
              const stored = await SecureStore.getItemAsync(KEY)
              if (stored == null) {
                return 'No token saved yet.'
              }
              setValue(stored)
              return 'Loaded the saved token.'
            })
          }}
        />
        <Button
          label="Delete token"
          onPress={() => {
            run(async () => {
              await SecureStore.deleteItemAsync(KEY)
              setValue('')
              return 'Deleted the token.'
            })
          }}
        />
      </Actions>
      <Note text={note} />
    </Panel>
  )
}
