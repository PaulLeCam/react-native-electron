import { type ReactNode, StrictMode, useCallback, useState } from 'react'
import {
  Appearance,
  type AppStateStatus,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useAppState,
  View,
} from 'react-native-electron'

import { AboutPanel } from './panels/About'
import { ClipboardPanel } from './panels/ClipboardPanel'
import { DialogsPanel } from './panels/Dialogs'
import { KeepAwakePanel, KeepDisplayAwake } from './panels/KeepAwake'
import { LanguagePanel } from './panels/Language'
import { LinksPanel, useDeepLinkedWebsite, type Website } from './panels/Links'
import { NotificationsPanel } from './panels/Notifications'
import { PrintPanel } from './panels/Print'
import { PrivacyPanel } from './panels/Privacy'
import { SecureStoragePanel } from './panels/SecureStorage'
import { SQLitePanel } from './panels/SQLite'
import { usePalette } from './theme'

type Section =
  | 'links'
  | 'clipboard'
  | 'dialogs'
  | 'notifications'
  | 'print'
  | 'secureStorage'
  | 'sqlite'
  | 'privacy'
  | 'keepAwake'
  | 'language'
  | 'about'

const SECTIONS: Array<{ id: Section; label: string }> = [
  { id: 'links', label: 'Links' },
  { id: 'clipboard', label: 'Clipboard' },
  { id: 'dialogs', label: 'Dialogs' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'print', label: 'Print' },
  { id: 'secureStorage', label: 'Secure storage' },
  { id: 'sqlite', label: 'SQLite' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'keepAwake', label: 'Keep awake' },
  { id: 'language', label: 'Language & region' },
  { id: 'about', label: 'About' },
]

type SchemeChoice = 'light' | 'dark' | 'system'

const SCHEME_CHOICES: Array<{ id: SchemeChoice; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
]

const APP_STATE_LABELS: Record<AppStateStatus, string> = {
  active: 'Window focused',
  inactive: 'Window not focused',
  background: 'Window hidden or minimized',
}

const styles = StyleSheet.create({
  window: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    borderRightWidth: 1,
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 16,
    width: 210,
  },
  appName: {
    fontSize: 13,
    fontWeight: '600',
    paddingBottom: 14,
    paddingHorizontal: 10,
  },
  sidebarItem: {
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  sidebarText: {
    fontSize: 14,
  },
  main: {
    flex: 1,
  },
  toolbar: {
    alignItems: 'center',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 32,
    paddingVertical: 12,
  },
  status: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  statusDot: {
    borderRadius: 4,
    height: 8,
    width: 8,
  },
  statusText: {
    fontSize: 13,
  },
  segmented: {
    borderRadius: 7,
    flexDirection: 'row',
    padding: 2,
  },
  segment: {
    borderRadius: 5,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  segmentText: {
    fontSize: 13,
  },
})

function Sidebar({
  section,
  onSelect,
}: {
  section: Section
  onSelect: (section: Section) => void
}) {
  const palette = usePalette()
  return (
    <View
      role="navigation"
      style={[
        styles.sidebar,
        { backgroundColor: palette.sidebar, borderRightColor: palette.border },
      ]}>
      <Text style={[styles.appName, { color: palette.secondary }]}>React Native Electron</Text>
      {SECTIONS.map(({ id, label }) => {
        const selected = id === section
        return (
          <Pressable
            aria-current={selected ? 'page' : undefined}
            key={id}
            onPress={() => {
              onSelect(id)
            }}
            style={({ hovered, focused }) => [
              styles.sidebarItem,
              focused && { outlineColor: palette.accent, outlineStyle: 'solid', outlineWidth: 2 },
              selected
                ? { backgroundColor: palette.selected }
                : hovered && { backgroundColor: palette.hover },
            ]}>
            <Text
              style={[
                styles.sidebarText,
                { color: palette.text, fontWeight: selected ? '600' : '400' },
              ]}>
              {label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Sets the color scheme of the whole app, including native dialogs and menus */
function AppearanceControl() {
  const palette = usePalette()
  const [choice, setChoice] = useState<SchemeChoice>('system')
  return (
    <View
      aria-label="Appearance"
      role="radiogroup"
      style={[styles.segmented, { backgroundColor: palette.hover }]}>
      {SCHEME_CHOICES.map(({ id, label }) => {
        const checked = id === choice
        return (
          <Pressable
            aria-checked={checked}
            key={id}
            onPress={() => {
              setChoice(id)
              Appearance.setColorScheme(id === 'system' ? 'unspecified' : id)
            }}
            role="radio"
            style={[styles.segment, checked && { backgroundColor: palette.surface }]}>
            <Text
              style={[styles.segmentText, { color: checked ? palette.text : palette.secondary }]}>
              {label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

function WindowStatus() {
  const palette = usePalette()
  const appState = useAppState()
  return (
    <View style={styles.status}>
      <View
        style={[
          styles.statusDot,
          { backgroundColor: appState === 'active' ? palette.positive : palette.border },
        ]}
      />
      <Text style={[styles.statusText, { color: palette.secondary }]}>
        {APP_STATE_LABELS[appState]}
      </Text>
    </View>
  )
}

export default function App() {
  const palette = usePalette()
  const [section, setSection] = useState<Section>('links')
  const [website, setWebsite] = useState<Website>('React Native')
  const [keepAwake, setKeepAwake] = useState(false)
  const [hiddenFromCapture, setHiddenFromCapture] = useState(false)

  const onDeepLink = useCallback((linked: Website) => {
    setWebsite(linked)
    setSection('links')
  }, [])
  useDeepLinkedWebsite(onDeepLink)

  let panel: ReactNode
  switch (section) {
    case 'links':
      panel = <LinksPanel onSelect={setWebsite} website={website} />
      break
    case 'clipboard':
      panel = <ClipboardPanel />
      break
    case 'dialogs':
      panel = <DialogsPanel />
      break
    case 'notifications':
      panel = <NotificationsPanel />
      break
    case 'print':
      panel = <PrintPanel />
      break
    case 'secureStorage':
      panel = <SecureStoragePanel />
      break
    case 'sqlite':
      panel = <SQLitePanel />
      break
    case 'privacy':
      panel = <PrivacyPanel hidden={hiddenFromCapture} onChange={setHiddenFromCapture} />
      break
    case 'keepAwake':
      panel = <KeepAwakePanel enabled={keepAwake} onChange={setKeepAwake} />
      break
    case 'language':
      panel = <LanguagePanel />
      break
    case 'about':
      panel = <AboutPanel />
      break
  }

  return (
    <StrictMode>
      {keepAwake ? <KeepDisplayAwake /> : null}
      <View style={[styles.window, { backgroundColor: palette.surface }]}>
        <Sidebar onSelect={setSection} section={section} />
        <View role="main" style={styles.main}>
          <View style={[styles.toolbar, { borderBottomColor: palette.border }]}>
            <WindowStatus />
            <AppearanceControl />
          </View>
          <ScrollView>{panel}</ScrollView>
        </View>
      </View>
    </StrictMode>
  )
}
