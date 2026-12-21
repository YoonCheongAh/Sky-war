import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import SkyWarShell from './SkyWar/SkyWarShell'
import { AuthProvider } from './auth/AuthContext'
import './index.css'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <SkyWarShell />
    </AuthProvider>
  </StrictMode>
)
