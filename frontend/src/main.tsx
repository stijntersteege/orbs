import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './styles/global.css'
import { App } from './app/App'
import { resolveLanguage, setLanguage } from './i18n'
import { loadSettings } from './lib/settings'

// Load the chosen language before the first paint, so nobody sees English flash by.
const languageReady = setLanguage(resolveLanguage(loadSettings().language)).catch(() => undefined)

function render() {
  void languageReady.then(() => mount())
}

function mount() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

// The live demo answers API calls in the browser. The import is dropped from normal builds.
if (import.meta.env.MODE === 'demo') {
  void import('./demo/install').then(({ installDemo }) => {
    installDemo()
    render()
  })
} else {
  render()
  // Notifications from orbs arrive through the service worker.
  void import('./lib/push').then(({ registerServiceWorker }) =>
    registerServiceWorker().catch(() => undefined),
  )
}
