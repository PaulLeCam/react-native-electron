import { AppRegistry } from 'react-native-electron'

import App from './App'

AppRegistry.registerComponent('App', () => App)
AppRegistry.runApplication('App', {
  initialProps: {},
  rootTag: document.getElementById('app') as HTMLElement,
})
