import type CommunityClipboard from '@react-native-clipboard/clipboard'
import type * as Expo from 'expo-clipboard'

import * as Clipboard from '../../src/clipboard.js'

export const expo: Pick<
  typeof Expo,
  | 'getStringAsync'
  | 'setStringAsync'
  | 'hasStringAsync'
  | 'getImageAsync'
  | 'setImageAsync'
  | 'hasImageAsync'
  | 'getUrlAsync'
  | 'setUrlAsync'
  | 'hasUrlAsync'
  | 'addClipboardListener'
  | 'removeClipboardListener'
> = Clipboard

// CommonJS package: the default import is the whole module under NodeNext resolution
type Community = (typeof CommunityClipboard)['default']

export const community: Pick<Community, 'getString' | 'setString' | 'hasString'> = Clipboard.default
