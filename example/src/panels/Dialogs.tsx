import { useState } from 'react'
import { Alert } from 'react-native-electron'

import { Actions, Button, Group, Note, Panel, Row } from '../components'

export function DialogsPanel() {
  const [response, setResponse] = useState<string | null>(null)

  return (
    <Panel
      description="Show native message boxes with Alert. Each button reports back which one was chosen."
      title="Dialogs">
      <Group>
        <Row first label="Last response" value={response ?? 'No dialog shown yet'} />
      </Group>
      <Actions>
        <Button
          label="Show information"
          onPress={() => {
            Alert.alert(
              'Sync complete',
              'All 24 notes are up to date.',
              [{ text: 'OK', onPress: () => setResponse('OK') }],
              'info',
            )
          }}
          primary
        />
        <Button
          label="Confirm deletion"
          onPress={() => {
            Alert.alert(
              'Delete this note?',
              'You can’t undo this action.',
              [
                { text: 'Delete', style: 'destructive', onPress: () => setResponse('Delete') },
                { text: 'Cancel', style: 'cancel', onPress: () => setResponse('Cancel') },
              ],
              'warning',
            )
          }}
        />
        <Button
          label="Report an error"
          onPress={() => {
            Alert.alert(
              'Couldn’t save the note',
              'The disk is full. Free some space, then try again.',
              [
                { text: 'Try again', onPress: () => setResponse('Try again') },
                { text: 'Dismiss', style: 'cancel', onPress: () => setResponse('Dismiss') },
              ],
              'error',
            )
          }}
        />
      </Actions>
      <Note text="Return presses the first button. Escape presses the button with the cancel style." />
    </Panel>
  )
}
