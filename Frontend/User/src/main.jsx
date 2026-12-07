import { createRoot } from 'react-dom/client'
// Self-hosted fonts (docs/brand/04-FONT-SPIKE.md), before the app CSS.
import '@fontsource-variable/atkinson-hyperlegible-next'
import '@fontsource/barlow-semi-condensed/700.css'
import '@fontsource/barlow-semi-condensed/800.css'
import './index.css'
import './styles/animations.css'
import App from './App.jsx'
import { setupPwa } from './pwa/registerPwa'

import { Provider } from 'react-redux'
import { store } from './store/store'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const queryClient = new QueryClient()
const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || ''

// Registers the service worker and wires the "New version available" flow.
setupPwa()

createRoot(document.getElementById('root')).render(
  <GoogleOAuthProvider clientId={googleClientId}>
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </Provider>
  </GoogleOAuthProvider>,
)
