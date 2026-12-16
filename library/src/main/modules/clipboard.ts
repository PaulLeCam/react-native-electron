import { ClipboardItem, clipboard, nativeImage } from 'electron'

import { channel } from '../../shared/channels.js'
import type { ClipboardImage } from '../../types.js'
import type { ModuleContext } from '../attach.js'

const DATA_URL_PREFIX = /^data:[^,]*;base64,/
// Added by Chromium when reading HTML on macOS
const CHARSET_PREFIX = /^<meta charset=['"]?utf-8['"]?>/i

async function readType(type: (mimeType: string) => boolean): Promise<Blob | null> {
  for (const item of await clipboard.read()) {
    const mimeType = item.types.find(type)
    if (mimeType != null) {
      const data = await item.getType(mimeType)
      return data instanceof Blob ? data : null
    }
  }
  return null
}

export function register({ handle }: ModuleContext): void {
  handle(channel('clipboard', 'getText'), async (_event, format) => {
    if (format === 'html') {
      const html = await readType((type) => type === 'text/html')
      if (html != null) {
        return (await html.text()).replace(CHARSET_PREFIX, '')
      }
    }
    return await clipboard.readText()
  })
  handle(channel('clipboard', 'setText'), async (_event, text, format) => {
    const value = String(text)
    if (format === 'html') {
      await clipboard.write([
        new ClipboardItem({ 'text/html': value, 'text/plain': value.replace(/<[^>]*>/g, '') }),
      ])
    } else {
      await clipboard.writeText(value)
    }
  })
  handle(channel('clipboard', 'hasText'), () => clipboard.has('text/plain'))
  handle(
    channel('clipboard', 'getImage'),
    async (_event, options): Promise<ClipboardImage | null> => {
      const blob = await readType((type) => type.startsWith('image/'))
      if (blob == null) {
        return null
      }
      const image = nativeImage.createFromBuffer(Buffer.from(await blob.arrayBuffer()))
      if (image.isEmpty()) {
        return null
      }
      const { format, jpegQuality } = (options ?? {}) as { format?: string; jpegQuality?: unknown }
      const quality =
        typeof jpegQuality === 'number' && !Number.isNaN(jpegQuality)
          ? Math.min(Math.max(jpegQuality, 0), 1)
          : 1
      const data =
        format === 'jpeg'
          ? `data:image/jpeg;base64,${image.toJPEG(Math.round(quality * 100)).toString('base64')}`
          : `data:image/png;base64,${image.toPNG().toString('base64')}`
      const { width, height } = image.getSize()
      return { data, size: { width, height } }
    },
  )
  handle(channel('clipboard', 'setImage'), async (_event, base64Image) => {
    const image = nativeImage.createFromBuffer(
      Buffer.from(String(base64Image).replace(DATA_URL_PREFIX, ''), 'base64'),
    )
    if (image.isEmpty()) {
      throw new Error('Invalid image')
    }
    const png = new Blob([new Uint8Array(image.toPNG())], { type: 'image/png' })
    await clipboard.write([new ClipboardItem({ 'image/png': png })])
  })
  handle(channel('clipboard', 'hasImage'), async () => {
    const items = await clipboard.read()
    return items.some((item) => item.types.some((type) => type.startsWith('image/')))
  })
}
