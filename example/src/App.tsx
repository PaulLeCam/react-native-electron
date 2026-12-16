import { type ReactNode, StrictMode, useEffect, useState } from 'react'
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native-electron'
import * as Clipboard from 'react-native-electron/clipboard'

const WEBSITES = {
  'React Native': 'https://reactnative.dev/docs/getting-started',
  'React Native for Web': 'https://reactnativeweb.dev',
  Electron: 'https://electronjs.org/docs/',
} as const

type Website = keyof typeof WEBSITES

const GREY_LIGHT = '#EEEEEE'
const GREY_DARK = '#333333'

const styles = StyleSheet.create({
  layout: {
    flex: 1,
    flexDirection: 'column',
  },
  layoutDark: {
    backgroundColor: GREY_DARK,
  },
  titleView: {
    padding: 20,
    paddingBottom: 0,
  },
  titleText: {
    fontSize: 32,
    textAlign: 'center',
  },
  titleTextDark: {
    color: GREY_LIGHT,
  },
  subtitleView: {
    padding: 10,
    paddingBottom: 20,
  },
  subtitleText: {
    fontSize: 24,
    textAlign: 'center',
  },
  subtitleTextDark: {
    color: GREY_LIGHT,
  },
  navBar: {
    backgroundColor: GREY_LIGHT,
    flexDirection: 'row',
  },
  navBarTab: {
    backgroundColor: GREY_LIGHT,
    borderColor: GREY_LIGHT,
    borderWidth: 7,
    padding: 3,
  },
  navBarTabActive: {
    borderBottomColor: GREY_DARK,
  },
  uriBar: {
    backgroundColor: GREY_DARK,
    flexDirection: 'row',
  },
  uriValueView: {
    flex: 1,
    padding: 10,
  },
  uriText: {
    color: 'white',
  },
  uriTouchable: {
    padding: 10,
  },
  webView: {
    height: 400,
  },
})

function getWebsite(nameOrURI: string | null): Website | undefined {
  for (const [name, uri] of Object.entries(WEBSITES)) {
    if (name === nameOrURI || uri === nameOrURI) {
      return name as Website
    }
  }
}

function NavBar({
  active,
  onSelect,
}: {
  active: Website | null
  onSelect: (website: Website) => void
}) {
  const tabs = (Object.keys(WEBSITES) as Array<Website>).map((website) => (
    <Pressable
      key={website}
      onPress={() => {
        onSelect(website)
      }}>
      <View style={[styles.navBarTab, active === website && styles.navBarTabActive]}>
        <Text>{website}</Text>
      </View>
    </Pressable>
  ))

  return <View style={styles.navBar}>{tabs}</View>
}

function UriBar({ uri }: { uri: string }) {
  return (
    <View style={styles.uriBar}>
      <View style={styles.uriValueView}>
        <Text numberOfLines={1} style={styles.uriText}>
          {uri}
        </Text>
      </View>
      <TouchableOpacity
        onPress={() => {
          Clipboard.setString(uri)
          Alert.alert('Copy to clipboard', `Copied URI to clipboard: ${uri}`)
        }}
        style={styles.uriTouchable}>
        <Text style={styles.uriText}>Copy to clipboard</Text>
      </TouchableOpacity>
      <TouchableOpacity
        onPress={() => {
          Linking.openURL(uri)
        }}
        style={styles.uriTouchable}>
        <Text style={styles.uriText}>Open in browser</Text>
      </TouchableOpacity>
    </View>
  )
}

function SelectUriBar() {
  return (
    <View style={styles.uriBar}>
      <View style={styles.uriValueView}>
        <Text numberOfLines={1} style={styles.uriText}>
          Select one of the projects above to load its documentation
        </Text>
      </View>
    </View>
  )
}

export default function App() {
  const isDark = useColorScheme() === 'dark'
  const [website, setWebSite] = useState<Website | null>(null)

  useEffect(() => {
    const handler = (e: { url: string }) => {
      const match = getWebsite(e.url)
      if (match != null) {
        setWebSite(match)
      }
    }
    const subscription = Linking.addEventListener('url', handler)

    Linking.getInitialURL().then((url) => {
      const match = getWebsite(url)
      if (match != null) {
        setWebSite(match)
      }
    })

    return () => {
      subscription.remove()
    }
  }, [])

  let uriBar: ReactNode
  if (website) {
    uriBar = <UriBar uri={WEBSITES[website]} />
  } else {
    uriBar = <SelectUriBar />
  }

  return (
    <StrictMode>
      <View style={[styles.layout, isDark && styles.layoutDark]}>
        <View style={styles.titleView}>
          <Text style={[styles.titleText, isDark && styles.titleTextDark]}>
            React Native Electron
          </Text>
        </View>
        <View style={styles.subtitleView}>
          <Text style={[styles.subtitleText, isDark && styles.subtitleTextDark]}>
            Electron extensions to React Native for Web on {Platform.nativeOS}
          </Text>
        </View>
        <NavBar active={website} onSelect={setWebSite} />
        {uriBar}
      </View>
    </StrictMode>
  )
}
