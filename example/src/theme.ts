import { useColorScheme } from 'react-native-electron'

export type Palette = {
  sidebar: string
  surface: string
  field: string
  border: string
  switchTrack: string
  text: string
  secondary: string
  accent: string
  accentText: string
  selected: string
  hover: string
  positive: string
  caution: string
}

// The accent is derived from Electron's logo teal, darkened for contrast on light backgrounds
const LIGHT: Palette = {
  sidebar: '#EEF0F2',
  surface: '#FFFFFF',
  field: '#F6F7F8',
  border: '#D9DDE1',
  switchTrack: '#B4BBC3',
  text: '#1D2024',
  secondary: '#5E6570',
  accent: '#2B7884',
  accentText: '#FFFFFF',
  selected: '#DCEBED',
  hover: '#E3E6E9',
  positive: '#2E8540',
  caution: '#A86200',
}

const DARK: Palette = {
  sidebar: '#1B1E22',
  surface: '#23272C',
  field: '#2B3036',
  border: '#3A4047',
  switchTrack: '#59616B',
  text: '#ECEEF0',
  secondary: '#9AA3AD',
  accent: '#6CC4D0',
  accentText: '#0E2A2E',
  selected: '#2C4448',
  hover: '#2A2F35',
  positive: '#63C474',
  caution: '#E3A33B',
}

export function usePalette(): Palette {
  return useColorScheme() === 'dark' ? DARK : LIGHT
}
