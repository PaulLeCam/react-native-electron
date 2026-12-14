import { AppRegistry } from 'react-native'

import App from './App'

console.log('in renderer')

AppRegistry.registerComponent('App', () => {
  console.log('register App component', App)
  return App
})
AppRegistry.runApplication('App', {
  rootTag: document.getElementById('app'),
})
