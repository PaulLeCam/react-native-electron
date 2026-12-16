import type { ReactNode } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native-electron'

import { usePalette } from './theme'

const styles = StyleSheet.create({
  panel: {
    gap: 24,
    maxWidth: 560,
    padding: 32,
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    marginTop: 6,
  },
  group: {
    borderRadius: 8,
    borderWidth: 1,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 16,
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rowLabel: {
    fontSize: 14,
  },
  rowValue: {
    flexShrink: 1,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  button: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  buttonText: {
    fontSize: 13,
    fontWeight: '500',
  },
  input: {
    borderRadius: 6,
    borderWidth: 1,
    fontSize: 14,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  note: {
    fontSize: 13,
    lineHeight: 19,
  },
})

export function Panel({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  const palette = usePalette()
  return (
    <View style={styles.panel}>
      <View>
        <Text role="heading" style={[styles.title, { color: palette.text }]}>
          {title}
        </Text>
        <Text style={[styles.description, { color: palette.secondary }]}>{description}</Text>
      </View>
      {children}
    </View>
  )
}

/** Grouped rows, the first row has no top border */
export function Group({ children }: { children: ReactNode }) {
  const palette = usePalette()
  return <View style={[styles.group, { borderColor: palette.border }]}>{children}</View>
}

/** Shows `value` as selectable text, or `children` for a control */
export function Row({
  label,
  value,
  children,
  first = false,
}: {
  label: string
  value?: string
  children?: ReactNode
  first?: boolean
}) {
  const palette = usePalette()
  return (
    <View
      style={[
        styles.row,
        !first && { borderTopColor: palette.border, borderTopWidth: StyleSheet.hairlineWidth },
      ]}>
      <Text style={[styles.rowLabel, { color: palette.secondary }]}>{label}</Text>
      {value == null ? (
        children
      ) : (
        <Text selectable style={[styles.rowValue, { color: palette.text }]}>
          {value}
        </Text>
      )}
    </View>
  )
}

export function Actions({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>
}

export function Button({
  label,
  onPress,
  primary = false,
}: {
  label: string
  onPress: () => void
  primary?: boolean
}) {
  const palette = usePalette()
  return (
    <Pressable
      onPress={onPress}
      role="button"
      style={({ hovered, pressed, focused }) => [
        styles.button,
        primary
          ? { backgroundColor: palette.accent, borderColor: palette.accent }
          : {
              backgroundColor: hovered ? palette.hover : palette.surface,
              borderColor: palette.border,
            },
        pressed && { opacity: 0.75 },
        focused && {
          outlineColor: palette.accent,
          outlineStyle: 'solid',
          outlineWidth: 2,
          outlineOffset: 2,
        },
      ]}>
      <Text style={[styles.buttonText, { color: primary ? palette.accentText : palette.text }]}>
        {label}
      </Text>
    </Pressable>
  )
}

export function Field({
  label,
  value,
  onChangeText,
}: {
  label: string
  value: string
  onChangeText: (value: string) => void
}) {
  const palette = usePalette()
  return (
    <TextInput
      aria-label={label}
      onChangeText={onChangeText}
      placeholder={label}
      placeholderTextColor={palette.secondary}
      style={[
        styles.input,
        { backgroundColor: palette.field, borderColor: palette.border, color: palette.text },
      ]}
      value={value}
    />
  )
}

/** Result of the last action, announced to screen readers */
export function Note({ text, tone = 'neutral' }: { text: string; tone?: 'neutral' | 'caution' }) {
  const palette = usePalette()
  return (
    <Text
      aria-live="polite"
      style={[styles.note, { color: tone === 'caution' ? palette.caution : palette.secondary }]}>
      {text}
    </Text>
  )
}
