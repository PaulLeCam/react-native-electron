import * as Clipboard from 'expo-clipboard'
import { useEffect } from 'react'
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native-electron'

import { Actions, Button, Note, Panel } from '../components'
import { usePalette } from '../theme'

export const WEBSITES = {
  'React Native': 'https://reactnative.dev/docs/getting-started',
  'React Native for Web': 'https://reactnativeweb.dev',
  Electron: 'https://electronjs.org/docs/',
} as const

export type Website = keyof typeof WEBSITES

const styles = StyleSheet.create({
  tabs: {
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: 20,
  },
  tab: {
    borderBottomWidth: 2,
    marginBottom: -1,
    paddingBottom: 8,
  },
  tabText: {
    fontSize: 14,
  },
  url: {
    borderRadius: 6,
    fontSize: 13,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
})

export function getWebsite(nameOrURL: string | null): Website | undefined {
  for (const [name, url] of Object.entries(WEBSITES)) {
    if (name === nameOrURL || url === nameOrURL) {
      return name as Website
    }
  }
}

/** Selects the website opened with a deep link, at launch or while running */
export function useDeepLinkedWebsite(onWebsite: (website: Website) => void): void {
  useEffect(() => {
    const select = (url: string | null) => {
      const website = getWebsite(url)
      if (website != null) {
        onWebsite(website)
      }
    }
    const subscription = Linking.addEventListener('url', (event) => {
      select(event.url)
    })
    Linking.getInitialURL().then(select)
    return () => {
      subscription.remove()
    }
  }, [onWebsite])
}

export function LinksPanel({
  website,
  onSelect,
}: {
  website: Website
  onSelect: (website: Website) => void
}) {
  const palette = usePalette()
  const url = WEBSITES[website]

  return (
    <Panel
      description="Pick a project, then copy its documentation link or open it in your browser. Launching the app with one of these links selects it."
      title="Links">
      <View role="tablist" style={[styles.tabs, { borderBottomColor: palette.border }]}>
        {(Object.keys(WEBSITES) as Array<Website>).map((name) => {
          const selected = name === website
          return (
            <Pressable
              aria-selected={selected}
              key={name}
              onPress={() => {
                onSelect(name)
              }}
              role="tab"
              style={({ hovered }) => [
                styles.tab,
                {
                  borderBottomColor: selected
                    ? palette.accent
                    : hovered
                      ? palette.border
                      : 'transparent',
                },
              ]}>
              <Text
                style={[styles.tabText, { color: selected ? palette.text : palette.secondary }]}>
                {name}
              </Text>
            </Pressable>
          )
        })}
      </View>
      <Text
        numberOfLines={1}
        selectable
        style={[styles.url, { backgroundColor: palette.field, color: palette.text }]}>
        {url}
      </Text>
      <Actions>
        <Button
          label="Open in browser"
          onPress={() => {
            Alert.alert('Open in browser?', url, [
              {
                text: 'Open',
                onPress: () => {
                  Linking.openURL(url)
                },
              },
              { text: 'Cancel', style: 'cancel' },
            ])
          }}
          primary
        />
        <Button
          label="Copy link"
          onPress={() => {
            Clipboard.setStringAsync(url)
          }}
        />
      </Actions>
      <Note text="Opening a link asks for confirmation with a native dialog." />
    </Panel>
  )
}
