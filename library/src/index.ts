// Export public APIs from react-native-web supported by react-native
export {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  AppRegistry,
  BackHandler,
  Button,
  DeviceEventEmitter,
  Dimensions,
  Easing,
  FlatList,
  findNodeHandle,
  I18nManager,
  Image,
  ImageBackground,
  InputAccessoryView,
  Keyboard,
  KeyboardAvoidingView,
  LayoutAnimation,
  LogBox,
  Modal,
  NativeEventEmitter,
  NativeModules,
  PanResponder,
  PixelRatio,
  PlatformColor,
  Pressable,
  processColor,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  SectionList,
  Share,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableHighlight,
  TouchableNativeFeedback,
  TouchableOpacity,
  TouchableWithoutFeedback,
  UIManager,
  useAnimatedColor,
  useAnimatedValue,
  useAnimatedValueXY,
  useColorScheme,
  useWindowDimensions,
  Vibration,
  View,
  VirtualizedList,
} from 'react-native-web'
export * as Alert from './apis/Alert.js'
// react-native-electron APIs
export { Appearance } from './apis/Appearance.js'
export { AppState, useAppState } from './apis/AppState.js'
export * as Linking from './apis/Linking.js'
export * as Platform from './apis/Platform.js'
export type { AppStateStatus } from './types.js'

// react-native APIs needed by some modules
export const unstable_batchedUpdates = (callback: () => void): void => {
  callback()
}

if (window.ReactNativeElectron == null) {
  console.warn(
    'Could not access React Native Electron APIs, make sure the "react-native-electron/preload" script is preloaded in this window.',
  )
}
