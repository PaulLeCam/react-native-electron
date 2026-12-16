import {
  getPermissionsAsync,
  type NotificationBehavior,
  SchedulableTriggerInputTypes,
  scheduleNotificationAsync,
  setNotificationHandler,
  useLastNotificationResponse,
} from 'expo-notifications'
import { useEffect, useState } from 'react'
import { Switch } from 'react-native-electron'

import { Actions, Button, Group, Note, Panel, Row } from '../components'
import { usePalette } from '../theme'

const SHOW_WHILE_FOCUSED: NotificationBehavior = {
  shouldShowBanner: true,
  shouldShowList: true,
  shouldPlaySound: true,
  shouldSetBadge: false,
}

export function NotificationsPanel() {
  const palette = usePalette()
  const lastResponse = useLastNotificationResponse()
  const [permission, setPermission] = useState('Checking…')
  const [showWhileFocused, setShowWhileFocused] = useState(false)
  const [result, setResult] = useState<string | null>(null)

  useEffect(() => {
    getPermissionsAsync().then(
      ({ granted }) => setPermission(granted ? 'Allowed' : 'Not supported on this system'),
      () => setPermission('Unavailable'),
    )
  }, [])

  useEffect(() => {
    setNotificationHandler(
      showWhileFocused ? { handleNotification: async () => SHOW_WHILE_FOCUSED } : null,
    )
    return () => {
      setNotificationHandler(null)
    }
  }, [showWhileFocused])

  const notify = (seconds: number) => {
    scheduleNotificationAsync({
      content: {
        title: 'Review the meeting notes',
        body: 'The notes from Monday’s planning meeting are ready to review.',
        data: { note: 'planning' },
      },
      trigger: seconds === 0 ? null : { type: SchedulableTriggerInputTypes.TIME_INTERVAL, seconds },
    }).then(
      () => {
        setResult(
          seconds === 0
            ? 'Notification sent.'
            : `Notification scheduled in ${seconds} seconds. Switch to another app to see it.`,
        )
      },
      (error: Error) => {
        setResult(`Couldn’t send the notification: ${error.message}`)
      },
    )
  }

  const opened = lastResponse?.notification.request.content.title
  return (
    <Panel
      description="Send system notifications now or later. Clicking a notification brings this window back."
      title="Notifications">
      <Group>
        <Row first label="Notifications" value={permission} />
        <Row label="Show while this window is focused">
          <Switch
            aria-label="Show while this window is focused"
            onValueChange={setShowWhileFocused}
            thumbColor="#FFFFFF"
            trackColor={{ false: palette.switchTrack, true: palette.accent }}
            value={showWhileFocused}
          />
        </Row>
        <Row
          label="Last opened"
          value={lastResponse === undefined ? 'Loading…' : (opened ?? 'No notification opened yet')}
        />
      </Group>
      <Actions>
        <Button label="Notify now" onPress={() => notify(0)} primary />
        <Button label="Notify in 10 seconds" onPress={() => notify(10)} />
      </Actions>
      <Note
        text={
          result ??
          'While this window is focused, notifications only show if the switch is on, as in Expo.'
        }
      />
    </Panel>
  )
}
