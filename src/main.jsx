import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import SkyWarShell from './SkyWar/SkyWarShell'
import { AuthProvider } from './auth/AuthContext'
import ErrorBoundary from './shared/ErrorBoundary'
import { watchErrors } from './shared/reportError'
import './index.css'

watchErrors()
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <SkyWarShell />
      </AuthProvider>
    </ErrorBoundary>
  </StrictMode>
)
