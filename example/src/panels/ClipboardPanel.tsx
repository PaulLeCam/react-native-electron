import * as Clipboard from 'expo-clipboard'
import { useState } from 'react'
import { Image, StyleSheet, View } from 'react-native-electron'

import { Actions, Button, Field, Note, Panel } from '../components'
import { usePalette } from '../theme'

const styles = StyleSheet.create({
  preview: {
    alignItems: 'flex-start',
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
  },
  image: {
    maxWidth: '100%',
  },
})

/** A small PNG drawn on a canvas, so the example has an image to copy */
function drawSwatch(color: string): string {
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 64
  const context = canvas.getContext('2d')
  if (context != null) {
    context.fillStyle = color
    context.fillRect(0, 0, 96, 64)
  }
  return canvas.toDataURL('image/png')
}

export function ClipboardPanel() {
  const palette = usePalette()
  const [text, setText] = useState('Hello from React Native Electron')
  const [image, setImage] = useState<Clipboard.ClipboardImage | null>(null)
  const [note, setNote] = useState('Copy text or an image, then paste it in another app.')

  const run = (action: () => Promise<string>) => {
    action().then(setNote, (error: Error) => {
      setNote(error.message)
    })
  }

  return (
    <Panel description="Read and write text and images on the system clipboard." title="Clipboard">
      <Field label="Text to copy" onChangeText={setText} value={text} />
      <Actions>
        <Button
          label="Copy text"
          onPress={() => {
            run(async () => {
              await Clipboard.setStringAsync(text)
              return 'Copied the text.'
            })
          }}
          primary
        />
        <Button
          label="Paste text"
          onPress={() => {
            run(async () => {
              if (!(await Clipboard.hasStringAsync())) {
                return 'The clipboard has no text.'
              }
              setText(await Clipboard.getStringAsync())
              return 'Pasted the text.'
            })
          }}
        />
        <Button
          label="Copy image"
          onPress={() => {
            run(async () => {
              await Clipboard.setImageAsync(drawSwatch(palette.accent))
              return 'Copied a 96 × 64 image.'
            })
          }}
        />
        <Button
          label="Paste image"
          onPress={() => {
            run(async () => {
              const pasted = await Clipboard.getImageAsync({ format: 'png' })
              setImage(pasted)
              return pasted == null
                ? 'The clipboard has no image.'
                : `Pasted a ${pasted.size.width} × ${pasted.size.height} image.`
            })
          }}
        />
      </Actions>
      <Note text={note} />
      {image == null ? null : (
        <View style={[styles.preview, { borderColor: palette.border }]}>
          <Image
            accessibilityLabel="Pasted image"
            source={{ uri: image.data }}
            style={[styles.image, { height: image.size.height, width: image.size.width }]}
          />
        </View>
      )}
    </Panel>
  )
}
